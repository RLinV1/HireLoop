## Why

After "I didn't submit this", the final copy of what the false submit sent stayed. Every later save of the form's answers, drafts and the real submit too, was refused as "kept", so the application's What You Sent showed answers from a submit that never happened.

## What Changes

- "I didn't submit this" turns the kept final copy back into a draft (Answers So Far). Later saves replace it, and the real submit keeps its own answers.

## Impact

`POST .../applications/{job_id}/finish` with outcome `unsubmitted`. No migration.
