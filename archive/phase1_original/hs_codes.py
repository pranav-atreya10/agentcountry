"""Match a BACI product (HS 2017) to the code version each country reported in.

exact   : the codes cover exactly the same product, so they can be added up
partial : the code number exists in both versions but its definition changed
"""
from dataclasses import dataclass

import pandas as pd

import config as c

HS12, HS17, HS22 = "H4", "H5", "H6"  # Comtrade's names for HS 2012, 2017 and 2022


@dataclass(frozen=True)
class Match:
    codes: tuple[str, ...]
    quality: str  # "exact", "partial" or "none"


def read_table(file_name: str, old_column: int, new_column: int) -> pd.DataFrame:
    """Read the correlation sheet as two columns: other (version) and hs17."""
    sheets = pd.read_excel(c.RAW / "hs" / file_name, sheet_name=None, header=None, dtype=str)
    names = [n for n in sheets if "orrelation" in n]
    if len(names) != 1:
        raise RuntimeError(f"Expected one correlation sheet in {file_name}, found {names}")
    t = sheets[names[0]].iloc[:, [old_column, new_column]].copy()
    t.columns = ["other", "hs17"]
    t = t.apply(lambda col: col.str.strip())
    return t[t["other"].str.fullmatch(r"\d{6}") & t["hs17"].str.fullmatch(r"\d{6}")].drop_duplicates()


def load_tables() -> dict[str, pd.DataFrame]:
    return {HS22: read_table("HS2022toHS2017.xlsx", 0, 1),
            HS12: read_table("HS2017toHS2012.xlsx", 2, 0)}


def match(hs17_code: str, version: str, tables: dict[str, pd.DataFrame]) -> Match:
    if version == HS17:
        return Match((hs17_code,), "exact")
    if version not in tables:
        return Match((), "none")
    t = tables[version]
    related = sorted(t.loc[t["hs17"] == hs17_code, "other"])
    if not related:
        return Match((), "none")
    if set(t.loc[t["other"].isin(related), "hs17"]) == {hs17_code}:
        return Match(tuple(related), "exact")
    if hs17_code in related:
        return Match((hs17_code,), "partial")
    return Match((), "none")
