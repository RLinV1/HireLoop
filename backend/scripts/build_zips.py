import argparse
import io
import urllib.request
import zipfile
from pathlib import Path

URL = "https://download.geonames.org/export/zip/US.zip"
OUT = Path(__file__).resolve().parents[1] / "data" / "zips.tsv"


def build(archive: bytes) -> str:
    with zipfile.ZipFile(io.BytesIO(archive)) as zf:
        text = zf.read("US.txt").decode("utf-8")
    rows = set()
    for line in text.splitlines():
        _, code, city, _, state, county, *_ = line.split("\t")
        if city and state and county:
            rows.add((code, city, state, county))
    head = [
        "# Derived from GeoNames (https://www.geonames.org), licensed CC BY 4.0.",
        "# Built by scripts/build_zips.py.",
        "# ZIP<TAB>city<TAB>state<TAB>county",
    ]
    return "\n".join([*head, *("\t".join(row) for row in sorted(rows))]) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description="Build data/zips.tsv from GeoNames' US postal codes.")
    parser.add_argument("--src", type=Path, help="GeoNames' US.zip; downloaded if omitted")
    args = parser.parse_args()
    if args.src:
        archive = args.src.read_bytes()
    else:
        with urllib.request.urlopen(URL, timeout=60) as resp:
            archive = resp.read()
    OUT.write_text(build(archive), encoding="utf-8", newline="\n")
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
