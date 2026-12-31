## Why

Every connector tool that saves replaces what it saved before, but each said `destructiveHint=False`. MCP calls a replace destructive, and a client uses the hint to decide whether to ask first.

## What Changes

- All ten save tools now say they are destructive. The issue named four; the other six also replace earlier data.
- A test pins every tool's hints, so a new tool must be sorted on purpose.

## Impact

Claude, or another MCP client, may ask before each save. What the tools save does not change.
