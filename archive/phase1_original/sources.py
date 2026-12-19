"""Download raw files and record where they came from."""
import hashlib
import json
import logging
from datetime import datetime, timezone
from pathlib import Path

import requests

log = logging.getLogger(__name__)


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as f:
        while block := f.read(1 << 20):
            digest.update(block)
    return digest.hexdigest()


def download(url: str, path: Path) -> None:
    """Download once. Later runs reuse the file. Writes <file>.source.json."""
    note = path.with_name(path.name + ".source.json")
    if path.exists() and note.exists():
        log.info("Using saved file %s", path.name)
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_name(path.name + ".part")
    log.info("Downloading %s", url)
    with requests.get(url, stream=True, timeout=120) as r:
        r.raise_for_status()
        expected = int(r.headers.get("Content-Length", 0))
        with open(partial, "wb") as f:
            for block in r.iter_content(1 << 20):
                f.write(block)
    size = partial.stat().st_size
    if expected and size != expected:
        raise RuntimeError(f"Incomplete download of {url}: {size} of {expected} bytes")
    partial.replace(path)
    note.write_text(json.dumps(
        {"url": url, "retrieved_at": now(), "bytes": size, "sha256": sha256(path)}, indent=2))
