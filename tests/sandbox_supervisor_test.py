import importlib.util
from pathlib import Path
from queue import SimpleQueue
import sys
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
            with patch.object(supervisor.http.client, "HTTPConnection", return_value=conn) as connect:
                supervisor.probe(url, 5, Event(), result)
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


if __name__ == "__main__":
    unittest.main()
