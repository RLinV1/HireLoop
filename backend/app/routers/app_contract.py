"""The lists the website and the apps share (docs/app-parity.md).

    GET /app-contract
        The Jobs page's filters: their names, kinds, choices and limits.

Open to anyone: it holds nothing about a user. The file is a copy of
`shared/app-contract.json`, written by `node shared/sync.mjs`.
"""

import json
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter

FILE = Path(__file__).resolve().parents[2] / "data" / "app-contract.json"

router = APIRouter()


@lru_cache
def contract() -> dict:
    return json.loads(FILE.read_text(encoding="utf-8"))


@router.get("/app-contract")
def app_contract() -> dict:
    return contract()
