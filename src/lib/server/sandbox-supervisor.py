import base64
import http.client
import json
import os
from pathlib import Path, PurePosixPath
import pwd
from queue import Empty, SimpleQueue
import re
import selectors
import shutil
import signal
import subprocess
import sys
import tarfile
from threading import Event, Thread
import time
from urllib.parse import urlsplit


CONTROL = Path("/opt/mistclone")
CHECKOUT = Path("/workspace/checkout")
PROC = Path("/proc")
RUNNER = "mistclone-runner"
MAX_ARCHIVE_BYTES = 64 * 1024 * 1024
MAX_ARCHIVE_ENTRIES = 5000
MAX_RESPONSE_HEADER_BYTES = 32 * 1024


def stage():
    account = pwd.getpwnam(RUNNER)
    CHECKOUT.mkdir(mode=0o755, parents=True)
    os.chown(CHECKOUT, account.pw_uid, account.pw_gid)
    root_name = None
    total = 0
    with tarfile.open(CONTROL / "source.tar.gz", "r|gz") as archive:
        for index, item in enumerate(archive, 1):
            total += item.size
            if index > MAX_ARCHIVE_ENTRIES or total > MAX_ARCHIVE_BYTES:
                raise ValueError("Checkout exceeds the archive limit")
            relative = PurePosixPath(item.name)
            if relative.is_absolute() or not relative.parts or ".." in relative.parts:
                raise ValueError("Unsafe checkout path")
            root_name = root_name or relative.parts[0]
            if relative.parts[0] != root_name or not (item.isdir() or item.isreg()):
                raise ValueError("Unsupported checkout entry")
            target = CHECKOUT.joinpath(*relative.parts[1:])
            if item.isdir():
                target.mkdir(mode=0o755, parents=True, exist_ok=True)
                continue
            if target == CHECKOUT:
                raise ValueError("Archive has no checkout root")
            target.parent.mkdir(mode=0o755, parents=True, exist_ok=True)
            with target.open("xb") as destination, archive.extractfile(item) as source:
                shutil.copyfileobj(source, destination)
            target.chmod(0o755 if item.mode & 0o111 else 0o644)
    edit_file = CONTROL / "readme.json"
    if edit_file.is_file():
        edit = json.loads(edit_file.read_text(encoding="utf-8"))
        if not re.fullmatch(r"readme(?:\.(?:md|markdown|txt))?", edit["path"], re.IGNORECASE | re.ASCII):
            raise ValueError("Expected a supported root README")
        readme = CHECKOUT / edit["path"]
        original = edit["original"].encode("utf-8")
        if not readme.is_file() or readme.is_symlink() or readme.stat().st_size != len(original):
            raise ValueError("The staged README does not match the pinned source")
        if readme.read_bytes() != original:
            raise ValueError("The staged README does not match the pinned source")
        readme.write_bytes(edit["amended"].encode("utf-8"))
    for path in CHECKOUT.rglob("*"):
        os.chown(path, account.pw_uid, account.pw_gid)


def final_http_status(connection, deadline):
    pending = b""
    remaining = MAX_RESPONSE_HEADER_BYTES
    while remaining > 0:
        time_left = deadline - time.monotonic()
        if time_left <= 0:
            return None
        connection.settimeout(time_left)
        data = connection.recv(min(4096, remaining))
        if not data:
            return None
        remaining -= len(data)
        pending += data
        while b"\r\n\r\n" in pending:
            header, _, pending = pending.partition(b"\r\n\r\n")
            status_line = header.split(b"\r\n", 1)[0]
            match = re.fullmatch(rb"HTTP/1\.[01] ([1-5][0-9]{2})(?: .*)?", status_line)
            if not match:
                return None
            status = int(match[1])
            if status >= 200:
                return status
    return None


def readiness_url(endpoint):
    url = urlsplit(endpoint)
    if (url.scheme != "http" or url.hostname not in ("localhost", "127.0.0.1")
            or not url.port or url.username or url.password or url.fragment):
        raise ValueError("Expected a documented loopback HTTP endpoint")
    return url


def listening_sockets(port):
    sockets = set()
    for table in ("tcp", "tcp6"):
        try:
            lines = (PROC / "net" / table).read_text().splitlines()[1:]
        except FileNotFoundError:
            if table == "tcp6":
                continue
            raise
        for line in lines:
            fields = line.split()
            if fields[3] == "0A" and int(fields[1].rsplit(":", 1)[1], 16) == port:
                sockets.add("socket:[" + fields[9] + "]")
    return sockets


def group_owns_listeners(listeners, group):
    if not listeners:
        return False
    remaining = listeners.copy()
    for entry in PROC.iterdir():
        if not entry.name.isdecimal():
            continue
        try:
            if os.getpgid(int(entry.name)) != group:
                continue
            for fd in (entry / "fd").iterdir():
                try:
                    remaining.discard(os.readlink(fd))
                except FileNotFoundError:
                    continue
        except (FileNotFoundError, ProcessLookupError):
            continue
        if not remaining:
            return True
    return False


def probe(url, deadline, stopped, result, group):
    path = url.path or "/"
    if url.query:
        path += "?" + url.query
    while not stopped.is_set():
        time_left = deadline - time.monotonic()
        if time_left <= 0:
            return
        # Retry short connection attempts while the server starts. Once connected,
        # allow the response to use the rest of the readiness window.
        if not group_owns_listeners(listening_sockets(url.port), group):
            stopped.wait(min(0.4, time_left))
            continue
        conn = http.client.HTTPConnection("127.0.0.1", url.port, timeout=min(0.3, time_left))
        try:
            conn.request("GET", path, headers={"Host": url.netloc, "Connection": "close"})
            status = final_http_status(conn.sock, deadline)
            if status is not None and group_owns_listeners(listening_sockets(url.port), group):
                result.put(status)
                return
        except (OSError, http.client.HTTPException):
            pass
        finally:
            conn.close()
        stopped.wait(min(0.4, max(0, deadline - time.monotonic())))


def record(directory, data):
    temporary = directory / "result.tmp"
    temporary.write_text(json.dumps(data), encoding="utf-8")
    temporary.replace(directory / "result.json")


def terminate(process):
    try:
        os.killpg(process.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    process.wait(timeout=2)


def execute(position, launch_id, deadline_ms, max_output):
    plan = json.loads((CONTROL / "plan.json").read_text(encoding="utf-8"))
    step = plan[position - 1]
    directory = CONTROL / launch_id
    directory.mkdir(mode=0o700)
    cwd = (CHECKOUT / step["cwd"]).resolve()
    if not cwd.is_relative_to(CHECKOUT) or not cwd.is_dir():
        record(directory, {"exitCode": None, "state": "INCOMPLETE", "httpStatus": None, "truncated": False})
        return
    endpoint = step["readinessEndpoint"]
    probe_url = readiness_url(endpoint) if endpoint else None
    if probe_url and listening_sockets(probe_url.port):
        record(directory, {"exitCode": None, "state": "INCOMPLETE", "httpStatus": None, "truncated": False})
        return
    account = pwd.getpwnam(RUNNER)
    wall_time_left = deadline_ms / 1000 - time.time()
    if wall_time_left <= 0:
        record(directory, {"exitCode": None, "state": "TIMED_OUT", "httpStatus": None, "truncated": False})
        return
    deadline = time.monotonic() + wall_time_left
    env = {
        "HOME": account.pw_dir,
        "PATH": "/usr/local/bin:/usr/bin:/bin",
        "LANG": "C.UTF-8",
        "CI": "true",
    }
    args = ["setpriv", "--no-new-privs", "bash", "--noprofile", "--norc",
            "-e", "-o", "pipefail", "-c", step["command"]]
    with (directory / "output").open("xb", buffering=0) as output, selectors.DefaultSelector() as selector:
        process = subprocess.Popen(args, cwd=cwd, env=env, user=account.pw_uid,
                                   group=account.pw_gid, extra_groups=[], start_new_session=True,
                                   stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        remaining_output = max(0, min(max_output, 65536))
        truncated = False
        http_status = None
        exit_code = None
        probe_result = SimpleQueue()
        probe_stopped = Event()
        try:
            selector.register(process.stdout, selectors.EVENT_READ)
            if probe_url:
                probe_thread = Thread(target=probe, args=(probe_url, deadline, probe_stopped, probe_result, process.pid), daemon=True)
                probe_thread.start()
            while True:
                time_left = deadline - time.monotonic()
                if time_left <= 0:
                    state = "TIMED_OUT"
                    break
                if selector.select(min(0.08, time_left)):
                    data = os.read(process.stdout.fileno(), 8192)
                    if data:
                        output.write(data[:remaining_output])
                        truncated |= len(data) > remaining_output
                        remaining_output = max(0, remaining_output - len(data))
                    else:
                        selector.unregister(process.stdout)
                exit_code = process.poll()
                now = time.monotonic()
                if now >= deadline:
                    state = "TIMED_OUT"
                    break
                if endpoint and exit_code is None:
                    try:
                        http_status = probe_result.get_nowait()
                    except Empty:
                        pass
                    else:
                        exit_code = process.poll()
                        if exit_code is None:
                            state = "PASSED" if http_status < 500 else "FAILED"
                            break
                        http_status = None
                if exit_code is not None:
                    # Drain bytes already in the pipe without waiting for descendants.
                    while selector.select(0):
                        data = os.read(process.stdout.fileno(), 8192)
                        if not data:
                            break
                        output.write(data[:remaining_output])
                        truncated |= len(data) > remaining_output
                        remaining_output = max(0, remaining_output - len(data))
                        if time.monotonic() >= deadline:
                            break
                    state = "PASSED" if exit_code == 0 and not endpoint else "FAILED"
                    break
        finally:
            probe_stopped.set()
            terminate(process)
            process.stdout.close()
    record(directory, {"exitCode": exit_code, "state": state, "httpStatus": http_status, "truncated": truncated})


def inspect(launch_id):
    directory = CONTROL / launch_id
    result = directory / "result.json"
    output = directory / "output"
    print(result.read_text(encoding="utf-8") if result.is_file() else "null", flush=True)
    if output.is_file():
        print(base64.b64encode(output.read_bytes()).decode("ascii"), end="")


if __name__ == "__main__":
    operation = sys.argv[1]
    if operation == "stage":
        stage()
    elif operation == "execute":
        execute(int(sys.argv[2]), sys.argv[3], int(sys.argv[4]), int(sys.argv[5]))
    elif operation == "inspect":
        inspect(sys.argv[2])
    else:
        raise ValueError("Unknown operation")
