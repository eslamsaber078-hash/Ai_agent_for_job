from threading import Lock
from collections import deque
import time

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Application, GeneratedMaterial, Job, UserProfile
from ..schemas import GENERATION_KINDS, GenerationRequest, GenerationResult
from ..services import pdf as pdf_service
from ..services import generate_material
from ..services.assistant import cv_for_pdf, review_copy, unmark_suggestions
from .deps import get_job_or_404
from .auth import get_current_profile

router = APIRouter(prefix="/api/assistant", tags=["assistant"])

# One generation per profile at a time. Each CV or letter costs provider quota and a
# worker thread for its whole timeout; a double submit (or a stuck client retrying)
# used to pay for both. The second call is told to wait instead of starting a copy.
_GENERATION_BUSY: set[int] = set()
_GENERATION_LOCK = Lock()
_GENERATION_ATTEMPTS = {}
_GENERATION_DAILY_LIMIT = 20


def _claim_generation(profile_id: int) -> bool:
    with _GENERATION_LOCK:
        if profile_id in _GENERATION_BUSY:
            return False
        now = time.monotonic()
        for owner, attempts in list(_GENERATION_ATTEMPTS.items()):
            while attempts and attempts[0] <= now - 86400:
                attempts.popleft()
            if not attempts:
                del _GENERATION_ATTEMPTS[owner]
        attempts = _GENERATION_ATTEMPTS.setdefault(profile_id, deque())
        if len(attempts) >= _GENERATION_DAILY_LIMIT:
            return False
        attempts.append(now)
        _GENERATION_BUSY.add(profile_id)
        return True


def _release_generation(profile_id: int) -> None:
    with _GENERATION_LOCK:
        _GENERATION_BUSY.discard(profile_id)


@router.post("/generate", response_model=GenerationResult)
def generate(req: GenerationRequest, db: Session = Depends(get_db), profile: UserProfile = Depends(get_current_profile)):
    return _generate(req, db, profile)


def _generate(req, db, profile, progress=lambda *args: None):
    if req.kind not in GENERATION_KINDS:
        raise HTTPException(status_code=422, detail=f"Unknown kind. Choose from: {', '.join(GENERATION_KINDS)}")
    if not _claim_generation(profile.id):
        raise HTTPException(status_code=409, detail="A generation is already running. Wait a moment.",
                            headers={"Retry-After": "5"})
    try:
        job = get_job_or_404(db, req.job_id, profile.id)
        progress(1, 3, "Job loaded")
        result = generate_material(db, job, profile, req.kind, req.extra_notes)
        progress(2, 3, "Material generated")
        # A draft for a job he already tracks belongs to that application, so the tracker
        # can show everything prepared for it.
        tracked = db.query(Application).filter(Application.job_id == job.id).first()
        db.add(GeneratedMaterial(job_id=job.id, application_id=tracked.id if tracked else None,
                                 kind=req.kind, content=result["content"],
                                 template_based=result["template_based"]))
        db.commit()
        progress(3, 3, "Material saved")
        return result
    finally:
        _release_generation(profile.id)


@router.get("/cv/{job_id}/pdf")
def cv_pdf(job_id: int, marked: bool = Query(True), db: Session = Depends(get_db),
           profile: UserProfile = Depends(get_current_profile)):
    """The CV written for this one ad, as a PDF — no tracker entry needed to get it.

    ``marked`` (the default) is the copy he reviews: additions the assistant suggested
    for this ad are drawn red and underlined. ``marked=False`` is the copy for the
    employer: the same additions, brackets and review notes removed.

    When this ad already has a CV draft, that reviewed text is what gets rendered —
    regenerating on every download is how the two copies could disagree.
    """
    job = get_job_or_404(db, job_id, profile.id)
    row = (db.query(GeneratedMaterial)
           .filter(GeneratedMaterial.job_id == job_id, GeneratedMaterial.kind == "cv")
           .order_by(GeneratedMaterial.created_at.desc()).first())
    if row is None:
        if not _claim_generation(profile.id):
            raise HTTPException(status_code=409, detail='Generation already running')
        try:
            content = cv_for_pdf(job, profile, marked=marked, allow_ai=False)
        finally:
            _release_generation(profile.id)
    else:
        content = review_copy(row.content) if marked else unmark_suggestions(row.content)
    return Response(pdf_service.render_text_pdf(content, name_line=True, title=f"CV - {job.title}"),
                    media_type="application/pdf")


@router.get("/materials/{job_id}")
def list_materials(job_id: int, db: Session = Depends(get_db), profile: UserProfile = Depends(get_current_profile)):
    get_job_or_404(db, job_id, profile.id)
    items = (
        db.query(GeneratedMaterial)
        .filter(GeneratedMaterial.job_id == job_id)
        .order_by(GeneratedMaterial.created_at.desc())
        .all()
    )
    return [
        dict(id=m.id, kind=m.kind, content=m.content, template_based=m.template_based,
             created_at=m.created_at)
        for m in items
    ]


@router.delete("/materials/{material_id}")
def delete_material(material_id: int, db: Session = Depends(get_db), profile: UserProfile = Depends(get_current_profile)):
    material = (
        db.query(GeneratedMaterial)
        .join(Job, GeneratedMaterial.job_id == Job.id)
        .filter(GeneratedMaterial.id == material_id, Job.profile_id == profile.id)
        .first()
    )
    if material is None:
        raise HTTPException(status_code=404, detail="Material not found")
    db.delete(material)
    db.commit()
    return {"deleted": True}


@router.post("/generate/stream")
def generate_stream(req: GenerationRequest, profile: UserProfile = Depends(get_current_profile)):
    from .streaming import stream_run
    from fastapi.encoders import jsonable_encoder
    owner = profile.id
    def runner(session, sites, emit):
        current = session.get(UserProfile, owner)
        if current is None:
            raise RuntimeError("Profile not found")
        result = _generate(req, session, current, lambda done, total, label: emit(done, total, "generation", label, ""))
        return {"type": "done", "result": jsonable_encoder(result)}
    return stream_run([], runner)
