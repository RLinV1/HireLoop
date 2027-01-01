## Why

An employer can post one title several times. Raymond tracked three Meow jobs all named "Software Engineer", with the same place, and the Tracker gave no way to tell which was which. Long titles were also cut to one line in List View and Card View, which hides the ending that differs.

## What Changes

- Tracked jobs at one company with the same title each show a line with what differs: the place, else the posting day, else that the posting closed, else the job ID from the apply link.
- Facts are added only until no two jobs read alike. A job whose title is the only one shows no extra line.
- List View and Card View show a title in up to two lines.

## Impact

Website only (`frontend/src/app/(seeker)/applications/`). No API change and no migration. Stored titles do not change: a list's shortened title is corrected to the employer's own in the scraper (#786).
