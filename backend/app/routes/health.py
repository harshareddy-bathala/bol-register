from fastapi import APIRouter

from ..providers.status import active_providers, keys

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health() -> dict:
    return {"status": "ok", "providers": active_providers(), "keys": keys()}
