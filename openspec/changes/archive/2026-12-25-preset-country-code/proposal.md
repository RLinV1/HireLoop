## Why

A phone box beside a country code box went in without the code only when the extension had filled the code box. When the page had already picked the code, the phone went in as "+44 20 7946 0958", so the code was sent twice (#353).

## What Changes

- A code box the page already set to the saved code (or to the saved country's name) counts too. One set to another code still leaves the phone whole.

## Impact

- `extension/` only.
