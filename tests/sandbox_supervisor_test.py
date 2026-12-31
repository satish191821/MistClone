import importlib.util
import json
from pathlib import Path
from queue import SimpleQueue
import sys
from tempfile import TemporaryDirectory
from threading import Event
import unittest
from unittest.mock import Mock, patch


path = Path(__file__).resolve().parents[1] / "src/lib/server/sandbox-supervisor.py"
spec = importlib.util.spec_from_file_location("sandbox_supervisor", path)
supervisor = importlib.util.module_from_spec(spec)
# The readiness tests do not use the Unix-only sandbox account lookup.
with patch.dict(sys.modules, {"pwd": Mock()}):
    spec.loader.exec_module(supervisor)


class ReadinessTest(unittest.TestCase):
    def test_reads_the_final_status_after_multiple_interim_responses(self):
        for status in (b"404", b"500"):
            with self.subTest(status=status):
                connection = Mock()
                connection.recv.side_effect = [
                    b"HTTP/1.1 100 Continue\r\n\r\nHTTP/1.1 103 Early Hints\r\n",
                    b"Link: </style.css>\r\n\r\nHTTP/1.1 " + status + b" Final\r\n\r\n",
                ]
                with patch.object(supervisor.time, "monotonic", return_value=0):
                    self.assertEqual(supervisor.final_http_status(connection, 5), int(status))

    def test_informational_status_alone_does_not_pass(self):
        connection = Mock()
        connection.recv.side_effect = [b"HTTP/1.1 103 Early Hints\r\n\r\n", b""]
        with patch.object(supervisor.time, "monotonic", return_value=0):
            self.assertIsNone(supervisor.final_http_status(connection, 5))

    def test_response_can_take_a_second_on_the_same_connection(self):
        elapsed = 0
        conn = Mock()

        def slow_response(_max_bytes):
            nonlocal elapsed
            self.assertGreaterEqual(conn.sock.settimeout.call_args.args[0], 1)
            elapsed += 1
            return b"HTTP/1.1 200 OK\r\n\r\n"

        conn.sock.recv.side_effect = slow_response
        result = SimpleQueue()
        url = supervisor.readiness_url("http://localhost:3000/check")
        with patch.object(supervisor.time, "monotonic", side_effect=lambda: elapsed):
            with (patch.object(supervisor.http.client, "HTTPConnection", return_value=conn) as connect,
                  patch.object(supervisor, "listening_sockets", return_value={"socket:[123]"}),
                  patch.object(supervisor, "group_owns_listeners", return_value=True)):
                supervisor.probe(url, 5, Event(), result, 50)
        self.assertEqual(result.get_nowait(), 200)
        connect.assert_called_once_with("127.0.0.1", 3000, timeout=0.3)
        conn.request.assert_called_once_with("GET", "/check", headers={"Host": "localhost:3000", "Connection": "close"})
        conn.close.assert_called_once()

    def test_respects_the_overall_deadline_with_an_incomplete_header(self):
        connection = Mock()
        connection.recv.return_value = b"HTTP/1.1 103"
        with patch.object(supervisor.time, "monotonic", side_effect=[0, 2]):
            self.assertIsNone(supervisor.final_http_status(connection, 1))
        connection.recv.assert_called_once()
        connection.settimeout.assert_called_once_with(1)

    def test_probe_does_not_contact_a_listener_outside_the_command_group(self):
        stopped = Mock()
        stopped.is_set.side_effect = [False, True]
        result = SimpleQueue()
        url = supervisor.readiness_url("http://localhost:3000/check")
        with (patch.object(supervisor.time, "monotonic", return_value=0),
              patch.object(supervisor, "listening_sockets", return_value={"socket:[123]"}),
              patch.object(supervisor, "group_owns_listeners", return_value=False) as owns,
              patch.object(supervisor.http.client, "HTTPConnection") as connect):
            supervisor.probe(url, 5, stopped, result, 50)
        owns.assert_called_once_with({"socket:[123]"}, 50)
        connect.assert_not_called()
        self.assertTrue(result.empty())

    def test_group_must_own_all_listeners(self):
        with TemporaryDirectory() as directory:
            proc = Path(directory)
            fd = proc / "50" / "fd"
            fd.mkdir(parents=True)
            (fd / "7").touch()
            with (patch.object(supervisor, "PROC", proc),
                  patch.object(supervisor.os, "getpgid", return_value=50, create=True),
                  patch.object(supervisor.os, "readlink", return_value="socket:[123]")):
                self.assertTrue(supervisor.group_owns_listeners({"socket:[123]"}, 50))
                self.assertFalse(supervisor.group_owns_listeners({"socket:[123]", "socket:[456]"}, 50))

    def execute_with_listener(self, listeners, exit_codes):
        with TemporaryDirectory() as directory:
            control = Path(directory)
            step = {"cwd": ".", "readinessEndpoint": "http://localhost:3000", "command": "npm start"}
            (control / "plan.json").write_text(json.dumps([step]), encoding="utf-8")
            process = Mock(pid=50)
            process.poll.side_effect = exit_codes
            selector = Mock()
            selector.__enter__ = Mock(return_value=selector)
            selector.__exit__ = Mock(return_value=False)
            selector.select.return_value = []

            def ready(_url, _deadline, _stopped, result, _group):
                result.put(200)

            with (patch.object(supervisor, "CONTROL", control),
                  patch.object(supervisor, "CHECKOUT", control.resolve()),
                  patch.object(supervisor, "listening_sockets", return_value=listeners),
                  patch.object(supervisor.pwd, "getpwnam", return_value=Mock(pw_dir="/home/runner")),
                  patch.object(supervisor.subprocess, "Popen", return_value=process) as launch,
                  patch.object(supervisor.selectors, "DefaultSelector", return_value=selector),
                  patch.object(supervisor, "Thread", side_effect=lambda target, args, **_: Mock(start=lambda: target(*args))),
                  patch.object(supervisor, "probe", side_effect=ready),
                  patch.object(supervisor, "terminate")):
                supervisor.execute(1, "launch", (supervisor.time.time() + 5) * 1000, 100)
            outcome = json.loads((control / "launch" / "result.json").read_text(encoding="utf-8"))
            return outcome, launch

    def test_occupied_port_is_incomplete_without_starting_a_command(self):
        outcome, launch = self.execute_with_listener({"socket:[123]"}, [])
        self.assertEqual(outcome["state"], "INCOMPLETE")
        self.assertIsNone(outcome["httpStatus"])
        launch.assert_not_called()

    def test_concurrent_exit_wins_over_a_queued_http_success(self):
        outcome, launch = self.execute_with_listener(set(), [None, 0])
        self.assertEqual(outcome["state"], "FAILED")
        self.assertEqual(outcome["exitCode"], 0)
        self.assertIsNone(outcome["httpStatus"])
        launch.assert_called_once()


if __name__ == "__main__":
    unittest.main()
