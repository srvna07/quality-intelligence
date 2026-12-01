import json
import threading
from typing import Any, TextIO

_lock = threading.Lock()
_stream: TextIO | None = None


def bind(stream: TextIO) -> None:
    global _stream
    _stream = stream


def emit(message_type: str, **payload: Any) -> None:
    if _stream is None:
        return
    line = json.dumps({"type": message_type, **payload}, ensure_ascii=False)
    with _lock:
        _stream.write(line + "\n")
        _stream.flush()


def log(line: str) -> None:
    emit("log", line=line)
