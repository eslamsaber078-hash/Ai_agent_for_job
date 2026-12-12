from types import SimpleNamespace
from app.services.eligibility import assess

def job(**kwargs):
    return SimpleNamespace(**({"title":"Developer","description":"","is_active":True,"is_demo":False,"url":"https://example.com/job"} | kwargs))

def test_explicit_residency_conflict():
    assert assess(job(description="Candidates must reside in Canada."), "Egypt")["eligibility"] == "blocked"

def test_country_mention_not_a_restriction():
    assert assess(job(description="Our team is based in Canada."), "Egypt")["eligibility"] == "review"

def test_unknown_home_is_not_blocked():
    assert assess(job(description="Must reside in Canada."), "")["eligibility"] == "review"

def test_inactive_and_demo():
    assert assess(job(is_active=False), "Egypt")["trust"] == "inactive"
    assert assess(job(is_demo=True), "Egypt")["trust"] == "demo"

def test_missing_link():
    assert "missing_application_url" in assess(job(url=""), "Egypt")["eligibility_reasons"]
