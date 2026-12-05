"""Every fixed quarantine reason a parser writes has an Urdu translation (owner, 2026-12-05): the
/ur/health/ page shows the most common reasons per table (the part before ':'), and English text
is only for values that come from the data itself."""

import ast
import json

from roshni.paths import REPO_ROOT


def _fixed_reasons() -> set[str]:
    out = set()
    for p in (REPO_ROOT / "src" / "roshni" / "parsers").glob("*.py"):
        if p.name.startswith("test_"):
            continue
        for n in ast.walk(ast.parse(p.read_text(encoding="utf-8"))):
            if not (isinstance(n, ast.Call) and getattr(n.func, "attr", "") == "reject" and n.args):
                continue
            a = n.args[-1]
            if isinstance(a, ast.Constant) and isinstance(a.value, str):
                text = a.value
            elif isinstance(a, ast.JoinedStr) and isinstance(a.values[0], ast.Constant):
                # f"time not readable: {got}": the fixed part before ':' is what health shows.
                text = "".join(v.value if isinstance(v, ast.Constant) else "{}" for v in a.values)
            else:
                continue
            head = text.split(":")[0]
            if "{}" not in head:
                out.add(head)
    return out


def test_every_fixed_quarantine_reason_is_translated():
    ur = json.loads((REPO_ROOT / "web" / "src" / "i18n" / "export-text.ur.json").read_text("utf-8"))
    reasons = _fixed_reasons()
    assert len(reasons) > 20
    assert sorted(r for r in reasons if r not in ur) == []
