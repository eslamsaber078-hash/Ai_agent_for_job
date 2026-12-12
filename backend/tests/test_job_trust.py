from datetime import datetime, timezone, timedelta
from types import SimpleNamespace
from app.services.job_trust import assess_trust

NOW = datetime(2026, 1, 1, tzinfo=timezone.utc)

def job(**kw):
    return SimpleNamespace(**({"is_active": True, "is_demo": False, "url": "https://example.com/job", "company": "Example", "description": "Developer", "expiry_date": None} | kw))

def test_complete_metadata_is_not_verified():
    assert assess_trust(job(), NOW)["trust"] == "unverified"

def test_expired():
    assert assess_trust(job(expiry_date=NOW-timedelta(days=1)), NOW)["trust"] == "expired"

def test_invalid_urls():
    for url in ("", "javascript:alert(1)", "https://", "https://user:pass@example.com", "https://exa mple.com"):
        assert assess_trust(job(url=url), NOW)["trust"] == "needs_review"

def test_missing_company():
    assert "company_missing" in assess_trust(job(company=""), NOW)["trust_reasons"]

def test_demo_inactive():
    assert assess_trust(job(is_demo=True), NOW)["trust"] == "demo"
    assert assess_trust(job(is_active=False), NOW)["trust"] == "inactive"
