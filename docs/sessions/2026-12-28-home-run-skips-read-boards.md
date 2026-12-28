# The home run leaves out boards it just read

- Raymond asked that repeated runs of `publish_from_home.py` not read the same boards twice. Two runs in a row had read 280 boards, 257 of them different: a run that gives up on `wd1`, `wd3` or `wd5` reaches the end of its list early and reads known boards again.
- The script now passes `--not-read-for 12`. The workflow and the stacks do not.

**Left:** iCIMS was still offline. The script asks its boards each run and will read them when it returns.
