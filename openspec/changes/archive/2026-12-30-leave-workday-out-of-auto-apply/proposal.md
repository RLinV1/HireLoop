## Why

Workday asks for an account, a sign-in and often an emailed link on every company's own site. Auto Apply can't get through those alone yet, so its Workday tabs stop and wait. Raymond asked to leave Workday out until it can.

## What Changes

- Auto Apply takes no Workday jobs: no button on the job, no matches, no batch, and a queue request is refused with the reason.
- A Workday job queued before stays in Up Next as Apply Yourself. The extension never opens it.
- The extension still fills a Workday form the person opens.
- The website no longer says Auto Apply sends Workday forms.

## Capabilities

### Modified Capabilities

- `auto-apply-settings`: which jobs Auto Apply takes.

## Impact

`NOT_YET` in `backend/app/auto_apply/hosts.py`. No migration. Taking `workday` out of it brings Workday back.
