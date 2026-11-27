from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlmodel import Session, select

from ..db import get_session
from ..models import AshaProfile

router = APIRouter(prefix="/api", tags=["profile"])

SUPPORTED = {"te", "hi", "en", "ta", "kn", "ml"}


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    languages: list[str] = Field(min_length=1, max_length=3)  # main first
    village: str = Field(min_length=1, max_length=80)
    phc: str = Field(default="", max_length=120)

    @field_validator("languages")
    @classmethod
    def _known(cls, langs: list[str]) -> list[str]:
        # Languages with full support: parser lexicon, read-back templates and UI strings.
        bad = [x for x in langs if x not in SUPPORTED]
        if bad or len(set(langs)) != len(langs):
            raise ValueError(f"languages must be distinct and in {sorted(SUPPORTED)}")
        return langs


def _profile(session: Session) -> AshaProfile:
    profile = session.exec(select(AshaProfile)).first()
    if profile is None:
        raise HTTPException(status_code=404, detail="profile_missing")
    return profile


@router.get("/profile")
def get_profile(session: Session = Depends(get_session)) -> AshaProfile:
    return _profile(session)


@router.put("/profile")
def put_profile(body: ProfileIn, session: Session = Depends(get_session)) -> AshaProfile:
    profile = _profile(session)
    profile.name = body.name
    profile.languages = list(body.languages)
    profile.village = body.village
    if body.phc:
        profile.phc = body.phc
    session.add(profile)
    session.commit()
    session.refresh(profile)
    return profile
