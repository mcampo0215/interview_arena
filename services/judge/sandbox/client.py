"""Unprivileged fixed-protocol client. No shell or user-selectable socket/path."""
import socket
import sys
MAX_REQUEST = 4 * 1024 * 1024
data = sys.stdin.buffer.read(MAX_REQUEST + 1)
if len(data) > MAX_REQUEST:
    raise SystemExit("Request too large")
with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as connection:
    connection.settimeout(15)
    connection.connect("/run/interviewarena-judge/broker.sock")
    connection.sendall(data)
    connection.shutdown(socket.SHUT_WR)
    reply = bytearray()
    while True:
        chunk = connection.recv(65536)
        if not chunk:
            break
        reply.extend(chunk)
        if len(reply) > 2 * 1024 * 1024:
            raise SystemExit("Reply too large")
sys.stdout.buffer.write(reply)
