# 2026-12-31: a test for a stream that drops

The audit thought httpx's `RemoteProtocolError` would escape `LLM.stream()`. With openai 3.24 it arrives as `APIConnectionError`, which `stream()` already handles, so no code changed. `tests/test_scout.py` now drops a real stream (an `httpx.AsyncByteStream` that raises) after some text and before any, so an SDK upgrade that stops wrapping it fails here.
