"""Is a downloaded file what its name says? A site under maintenance can answer 200 with a web page
or an empty body; stored as a workbook or PDF, that page would break every later parse (all stored
versions are read again each day). Checked before storing, and again before parsing."""

import io
import zipfile
from pathlib import Path


def content_problem(content: bytes, suffix: str) -> str | None:
    """Why `content` cannot be a file of type `suffix` (".pdf", ".xlsx", ...), or None."""
    if not content.strip():
        return "empty file"
    suffix = suffix.lower()
    if suffix == ".xlsx":
        # The directory of a zip is at its end, so this also catches a cut-off download.
        return None if zipfile.is_zipfile(io.BytesIO(content)) else "not an Excel workbook"
    if suffix == ".pdf":
        return None if b"%PDF" in content[:1024] else "not a PDF"
    return None


def file_problem(path: Path) -> str | None:
    """The same check for a stored file. A missing file is not judged here: a log entry without
    its file means the store itself is damaged, and reading it must fail loudly."""
    return content_problem(path.read_bytes(), path.suffix) if path.exists() else None
