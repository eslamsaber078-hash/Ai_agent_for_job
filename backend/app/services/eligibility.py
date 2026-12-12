"""Conservative eligibility evidence, independent of match score or AI."""
import re

_COUNTRIES = {
    "egypt": r"egypt|مصر",
    "us": r"united states|u\.?s\.?a?\.?|america",
    "uk": r"united kingdom|u\.?k\.?|britain",
    "canada": r"canada",
    "india": r"india",
    "germany": r"germany",
}

def _country(value):
    value = (value or "").strip().lower()
    for key, pattern in _COUNTRIES.items():
        if re.fullmatch(pattern, value):
            return key
    return None

def assess(job, home):
    """Never infer work authorization from a remote flag or missing metadata."""
    reasons = []
    if not getattr(job, "is_active", True):
        return {"eligibility": "blocked", "eligibility_reasons": ["inactive_posting"], "trust": "inactive"}
    if getattr(job, "is_demo", False):
        return {"eligibility": "blocked", "eligibility_reasons": ["demo_posting"], "trust": "demo"}
    title = getattr(job, "title", "") or ""
    description = getattr(job, "description", "") or ""
    text = title + "\n" + description
    own = _country(home)
    for key, pattern in _COUNTRIES.items():
        # Explicit residency restrictions only. A country mention alone is not enough.
        restricted = re.search(r"\b(?:must (?:be based|reside|live|be located) in|only candidates (?:based |located )?in)\s+(?:the\s+)?(?:" + pattern + r")(?=\s|[.,;)]|$)", text, re.I)
        if restricted:
            if own and own != key:
                return {"eligibility": "blocked", "eligibility_reasons": ["explicit_residency_conflict"], "trust": "unverified"}
            reasons.append("residency_requirement")
    if not getattr(job, "url", ""):
        reasons.append("missing_application_url")
    if not reasons:
        reasons.append("eligibility_not_confirmed")
    return {"eligibility": "review", "eligibility_reasons": reasons, "trust": "unverified"}
