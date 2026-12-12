from app.api import assistant

def test_generation_quota_and_owner_isolation():
    for _ in range(assistant._GENERATION_DAILY_LIMIT):
        assert assistant._claim_generation(901)
        assistant._release_generation(901)
    assert not assistant._claim_generation(901)
    assert assistant._claim_generation(902)
    assistant._release_generation(902)
