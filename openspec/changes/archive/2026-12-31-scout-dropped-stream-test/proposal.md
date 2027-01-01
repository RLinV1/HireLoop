## Why

The 2026-12-31 audit expected a connection lost in the middle of Scout's streamed reply to raise httpx's own error, which `stream()` does not catch. A test with a stream that really drops shows the SDK wraps it, so the reply ends with "Scout lost its connection mid-reply." No test covered that path, only injected SDK errors.

## What Changes

- Two tests on the real OpenAI client with a stream that drops: after some text (cut off) and before any (Scout is offline).

## Impact

Tests only.
