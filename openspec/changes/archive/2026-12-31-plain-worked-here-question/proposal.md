# Plainer choices for "Have you worked here before?"

## Why

The choices Answer No and Leave It for Me still made the user think about what HireLoop does instead of what is true. Raymond found them confusing.

## What Changes

- My Profile asks "Have you worked here before?" as the form does, with No and Ask Me Each Time. Picking No makes HireLoop answer No.
- Only the words change. The stored values keep their meaning: `yes` is No, `no` is Ask Me Each Time.

## Impact

The By Site part of My Profile, and the docs. No API change, no migration, no extension change.
