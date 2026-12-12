from fastapi import APIRouter

from .. import config, human
from ..db import backend_name
from ..providers.status import active_providers, keys

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health() -> dict:
    return {"status": "ok", "providers": active_providers(), "keys": keys(), "database": backend_name(),
            "human_check": human.enabled(), "sandbox": config.demo_sandbox()}
