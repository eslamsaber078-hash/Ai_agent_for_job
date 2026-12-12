"""Local posting evidence; never claims live URL or employer verification."""
from datetime import datetime, timezone
from urllib.parse import urlsplit

def assess_trust(job, now=None):
    now = now or datetime.now(timezone.utc)
    reasons = []
    state = "unverified"
    if getattr(job, "is_demo", False):
        return {"trust": "demo", "trust_reasons": ["demo_posting"]}
    if not getattr(job, "is_active", True):
        return {"trust": "inactive", "trust_reasons": ["inactive_posting"]}
    expiry = getattr(job, "expiry_date", None)
    if expiry is not None:
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        if expiry <= now:
            return {"trust": "expired", "trust_reasons": ["declared_expiry_passed"]}
    url = getattr(job, "url", "") or ""
    try:
        parsed = urlsplit(url)
        valid = parsed.scheme in ("https", "http") and bool(parsed.hostname) and not parsed.username and not parsed.password and not any(ch.isspace() for ch in url)
    except ValueError:
        valid = False
    if not valid:
        reasons.append("missing_or_invalid_listing_url")
    if not (getattr(job, "company", "") or "").strip():
        reasons.append("company_missing")
    if not (getattr(job, "description", "") or "").strip():
        reasons.append("description_missing")
    if reasons:
        state = "needs_review"
    else:
        reasons.append("live_availability_not_verified")
    return {"trust": state, "trust_reasons": reasons}
