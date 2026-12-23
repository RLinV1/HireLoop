"""Prints the id of the newest available iPhone simulator on iOS 17 or later,
no newer than the Xcode's simulator SDK (argument 1, such as 18.5): a
runtime newer than the SDK can run the app, but XCUITest then fails to reach
some elements (the tab bar, on iOS 26 with Xcode 16.4).

Reads `xcrun simctl list devices available -j` on stdin. Standard library only.
"""

import json
import re
import sys


def main() -> None:
    sdk = tuple(int(p) for p in sys.argv[1].split(".")[:2]) if len(sys.argv) > 1 else (99, 0)
    devices = json.load(sys.stdin)["devices"]
    best = None
    for runtime, items in devices.items():
        m = re.search(r"iOS-(\d+)-(\d+)", runtime)
        if not m or int(m.group(1)) < 17:
            continue
        version = (int(m.group(1)), int(m.group(2)))
        if version > sdk:
            continue
        for d in items:
            if not d.get("isAvailable", True) or not d["name"].startswith("iPhone"):
                continue
            # Prefer a plain "iPhone NN" over Pro/Max/SE at the same iOS version.
            plain = re.fullmatch(r"iPhone \d+", d["name"]) is not None
            key = (version, plain, d["name"])
            if best is None or key > best[0]:
                best = (key, d["udid"])
    if best is None:
        sys.exit("No iPhone simulator on iOS 17 or later")
    print(best[1])


if __name__ == "__main__":
    main()
