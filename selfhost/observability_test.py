import base64
import json
import pathlib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = pathlib.Path(__file__).parent
GRAFANA = "http://127.0.0.1:3001"
API = "http://127.0.0.1:8000"
WAIT_S = 240
VARIABLES = {"$__rate_interval": "2m", "$__range": "10m", "$service": ".+", "$search": ""}


def password() -> str:
    lines = (HERE / ".env").read_text(encoding="utf-8").splitlines()
    return next(line.split("=", 1)[1] for line in lines if line.startswith("GRAFANA_PASSWORD="))


def grafana(path: str) -> dict:
    token = base64.b64encode(f"admin:{password()}".encode()).decode()
    request = urllib.request.Request(GRAFANA + path, headers={"Authorization": f"Basic {token}"})
    with urllib.request.urlopen(request, timeout=10) as answer:
        return json.load(answer)


def rows(source: str, expression: str) -> list:
    for name, value in VARIABLES.items():
        expression = expression.replace(name, value)
    query = urllib.parse.urlencode({"query": expression})
    path = "loki/api/v1/query_range" if source == "loki" else "api/v1/query"
    return grafana(f"/api/datasources/proxy/uid/{source}/{path}?{query}")["data"]["result"]


def problems() -> list[str]:
    found = []
    for panel in grafana("/api/dashboards/uid/hireloop")["dashboard"]["panels"]:
        for target in panel["targets"]:
            result = rows(target["datasource"]["uid"], target["expr"])
            if not result:
                found.append(f"{panel['title']}: no data for {target['expr']}")
            elif any(row.get("value", [0, "0"])[1] == "NaN" for row in result):
                found.append(f"{panel['title']}: not a number for {target['expr']}")
    down = [row["metric"]["service"] for row in rows("prometheus", "probe_success") if row["value"][1] != "1"]
    found += [f"{service} is down" for service in down]
    services = {row["metric"]["service"] for row in rows("prometheus", "probe_success")}
    if services != {"Website", "API", "Database", "Supabase"}:
        found.append(f"probed services: {sorted(services)}")
    names = {row["metric"]["name"] for row in rows("prometheus", 'container_memory_working_set_bytes{name=~".+"}')}
    if not any("api" in name for name in names):
        found.append(f"no memory number for the API's container, only {sorted(names)}")
    return found


def public_metrics_status() -> int:
    try:
        with urllib.request.urlopen(f"{API}/metrics", timeout=10) as answer:
            return answer.status
    except urllib.error.HTTPError as refused:
        return refused.code


def main() -> int:
    if public_metrics_status() != 404:
        print("The API's public port serves /metrics")
        return 1
    deadline = time.monotonic() + WAIT_S
    while True:
        urllib.request.urlopen(f"{API}/app-contract", timeout=10).close()
        try:
            found = problems()
        except (OSError, KeyError) as error:
            found = [f"Grafana: {error!r}"]
        if not found:
            print("Every panel of the HireLoop dashboard has data")
            return 0
        if time.monotonic() > deadline:
            print("\n".join(found))
            return 1
        time.sleep(10)


if __name__ == "__main__":
    sys.exit(main())
