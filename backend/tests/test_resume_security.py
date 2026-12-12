import io
import zipfile
from app.api.profile import _extract_docx_text

def test_document_xml_size_limit():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("word/document.xml", b"x" * (4 * 1024 * 1024 + 1))
    assert _extract_docx_text(buf.getvalue()) is None

def test_small_document_still_readable():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as archive:
        archive.writestr("word/document.xml", "<w:p><w:t>Flutter</w:t></w:p>")
    assert "Flutter" in _extract_docx_text(buf.getvalue())
