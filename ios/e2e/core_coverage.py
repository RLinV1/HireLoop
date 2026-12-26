import json
import sys


def percent(report: dict) -> float:
    lines = [f["summary"]["lines"] for f in report["data"][0]["files"] if "/Sources/HireLoopCore/" in f["filename"]]
    total = sum(one["count"] for one in lines)
    if not total:
        raise SystemExit("No HireLoopCore source file is in the coverage report.")
    return 100 * sum(one["covered"] for one in lines) / total


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as file:
        found = percent(json.load(file))
    print(f"HireLoopCore line coverage: {found:.1f}% (at least {sys.argv[2]}% needed)")
    sys.exit(found < float(sys.argv[2]))
