"""Renders the invented sample packet (F0.1) to PDFs with ReportLab.

Source text lives in src/content/sample-packet/source/*.txt; "=== PAGE ===" starts a new page.
Run: python scripts/build-sample-packet.py
"""
from pathlib import Path

from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src/content/sample-packet/source"
OUT = ROOT / "src/content/sample-packet"

styles = getSampleStyleSheet()


def render(txt: Path) -> Path:
    pdf = OUT / (txt.stem + ".pdf")
    story = []
    pages = txt.read_text(encoding="utf-8").split("=== PAGE ===")
    for n, page in enumerate(pages):
        if n:
            story.append(PageBreak())
        for i, line in enumerate(l for l in page.strip().splitlines()):
            if not line.strip():
                story.append(Spacer(1, 8))
                continue
            esc = line.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            style = styles["Title"] if (n == 0 and i == 0) else styles["BodyText"]
            story.append(Paragraph(esc, style))
    doc = SimpleDocTemplate(str(pdf), pagesize=letter, title=txt.stem, author="Course Cram sample (invented)", invariant=1)
    doc.build(story)
    return pdf


if __name__ == "__main__":
    for txt in sorted(SRC.glob("*.txt")):
        print("wrote", render(txt).relative_to(ROOT))
