"""Small client for UN Comtrade's official free preview service (no key needed).

Every response is saved in data/raw/comtrade, so a rerun makes no new requests.
"""
import hashlib
import json
import logging
import time

import pandas as pd
import requests

import config as c
from sources import now

log = logging.getLogger(__name__)
FOLDER = c.RAW / "comtrade"
COLUMNS = ["reporterCode", "partnerCode", "cmdCode", "classificationCode", "primaryValue",
           "netWgt", "isNetWgtEstimated"]
_last_call = 0.0


def get(path: str, params: dict[str, str]) -> list[dict]:
    """Return the rows of one request, from the saved copy if there is one."""
    global _last_call
    key = path + "?" + "&".join(f"{k}={v}" for k, v in sorted(params.items()))
    saved = FOLDER / f"{hashlib.sha256(key.encode()).hexdigest()[:20]}.json"
    if saved.exists():
        return json.loads(saved.read_text())["response"]["data"]

    for attempt in range(1, 7):
        time.sleep(max(0.0, c.COMTRADE_SECONDS_BETWEEN_CALLS - (time.monotonic() - _last_call)))
        try:
            r = requests.get(f"{c.COMTRADE_API}/{path}", params=params, timeout=90)
            problem = f"HTTP {r.status_code}: {r.text[:200]}"
        except (requests.ConnectionError, requests.Timeout) as error:
            r, problem = None, str(error)
        _last_call = time.monotonic()
        if r is not None and r.status_code == 200:
            body = r.json()
            if body.get("error") or body.get("data") is None:
                raise RuntimeError(f"Comtrade returned an error for {key}: {body.get('error')}")
            FOLDER.mkdir(parents=True, exist_ok=True)
            saved.write_text(json.dumps({"request": key, "retrieved_at": now(), "response": body}))
            return body["data"]
        if r is not None and r.status_code not in (429, 500, 502, 503, 504):
            raise RuntimeError(f"Comtrade refused {key}: {problem}")
        retry_after = r.headers.get("Retry-After", "") if r is not None else ""
        wait = max(int(retry_after) if retry_after.isdigit() else 0, 10 * attempt)
        log.warning("Attempt %d failed (%s). Waiting %d s.", attempt, problem, wait)
        time.sleep(wait)
    raise RuntimeError(f"Comtrade request failed 6 times: {key}")


def trade(year: int, flow: str, codes: list[str], **country: int) -> pd.DataFrame:
    """Annual totals. flow is M (imports) or X (exports).

    country is partnerCode=... (who sold) or reporterCode=... (who reported).
    """
    frames = []
    for code in codes:
        rows = get("preview/C/A/HS", {
            "period": str(year), "flowCode": flow, "cmdCode": code, "partner2Code": "0",
            "customsCode": "C00", "motCode": "0", **{k: str(v) for k, v in country.items()}})
        if len(rows) >= c.COMTRADE_ROW_LIMIT:
            raise RuntimeError(f"Result for {code}, {year} may be cut off at {len(rows)} rows")
        frames.append(pd.DataFrame(rows, columns=COLUMNS))
    df = pd.concat(frames, ignore_index=True)
    if df.duplicated(["reporterCode", "partnerCode", "cmdCode"]).any():
        raise RuntimeError(f"Duplicate Comtrade rows for {codes}, {year}, {country}")
    return df


def reporting_versions(year: int) -> dict[int, str]:
    """Countries with annual data for this year -> the HS version they used."""
    rows = get("getDA/C/A/HS", {"period": str(year)})
    versions: dict[int, str] = {}
    for row in rows:
        code = int(row["reporterCode"])
        if versions.get(code, row["classificationCode"]) != row["classificationCode"]:
            raise RuntimeError(f"Reporter {code} lists two HS versions in {year}")
        versions[code] = row["classificationCode"]
    if not versions:
        raise RuntimeError(f"Comtrade lists no reporters for {year}")
    return versions
