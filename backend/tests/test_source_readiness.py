from app.services import providers

def test_adzuna_requires_both_credentials(monkeypatch):
    monkeypatch.setattr(providers.config, "ADZUNA_APP_ID", "test")
    monkeypatch.setattr(providers.config, "ADZUNA_APP_KEY", "")
    assert not providers.source_key_ready("adzuna")
    monkeypatch.setattr(providers.config, "ADZUNA_APP_KEY", "test")
    assert providers.source_key_ready("adzuna")

def test_unconfigured_source_skips_network(monkeypatch):
    monkeypatch.setattr(providers.config, "RAPIDAPI_KEY", "")
    provider = providers.JSearchProvider()
    def forbidden(*args):
        raise AssertionError("Network must not be called")
    monkeypatch.setattr(provider, "fetch", forbidden)
    jobs, failure, errors = next(providers._fetch_providers([provider], ["Flutter"], [], [], False, True))
    assert jobs == []
    assert failure is None
    assert "API key required" in errors[0]
