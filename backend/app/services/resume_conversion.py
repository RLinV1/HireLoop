"""Render uploaded Word resumes to PDF without changing their layout."""

import asyncio
import os
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from app.services.text_extraction import MAX_SIZE, PDF_MAGIC, UploadRejected

_PROFILE = """<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry">
  <item oor:path="/org.openoffice.Office.Common/Security/Scripting">
    <prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop>
  </item>
  <item oor:path="/org.openoffice.Office.Writer/Content/Update">
    <prop oor:name="Link" oor:op="fuse"><value>0</value></prop>
  </item>
</oor:items>"""


def _render(contents: bytes) -> bytes:
    binary = shutil.which("soffice.com") or shutil.which("soffice")
    if not binary:
        raise UploadRejected("Word to PDF conversion is unavailable. Upload a PDF instead.", 503)

    with TemporaryDirectory(prefix="hireloop-resume-") as directory:
        root = Path(directory).resolve()
        source = root / "resume.docx"
        source.write_bytes(contents)
        profile = root / "profile"
        (profile / "user").mkdir(parents=True)
        (profile / "user" / "registrymodifications.xcu").write_text(_PROFILE, encoding="utf-8")
        # The renderer needs no server credentials or shared office profile.
        env = {key: os.environ[key] for key in ("PATH", "SystemRoot", "WINDIR", "LANG") if key in os.environ}
        env.update(HOME=directory, TMPDIR=directory, TMP=directory, TEMP=directory)
        try:
            subprocess.run(
                [binary, f"-env:UserInstallation={profile.as_uri()}", "--headless",
                 "--convert-to", "pdf:writer_pdf_Export", "--outdir", str(root), str(source)],
                check=True, timeout=30, cwd=root, env=env,
                stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            with (root / "resume.pdf").open("rb") as output:
                pdf = output.read(MAX_SIZE + 1)
        except (OSError, subprocess.SubprocessError) as exc:
            raise UploadRejected("Could not convert that Word resume. Upload it as a PDF instead.", 422) from exc
        if not pdf.startswith(PDF_MAGIC):
            raise UploadRejected("Could not convert that Word resume. Upload it as a PDF instead.", 422)
        if len(pdf) > MAX_SIZE:
            raise UploadRejected("The converted PDF must be under 5 MB.", 413)
        return pdf


async def docx_to_pdf(contents: bytes) -> bytes:
    return await asyncio.to_thread(_render, contents)
