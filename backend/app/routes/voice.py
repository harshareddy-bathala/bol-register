"""POST /api/stt and POST /api/tts — keyed speech providers (Sarvam).

Without a key both answer HTTP 503 {"error": "key_not_set"} and the app
uses the browser instead. If Sarvam fails: HTTP 502 {"error": "provider_failed"},
and the browser takes over too. Audio and text are never logged or stored.
"""

from fastapi import APIRouter, File, Form, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

from ..providers import stt, tts
from ..providers.sarvam import KeyNotSet, ProviderError

router = APIRouter(prefix="/api", tags=["voice"])

NO_STORE = {"Cache-Control": "no-store"}


def _error(status: int, code: str) -> JSONResponse:
    return JSONResponse({"error": code}, status_code=status, headers=NO_STORE)


@router.post("/stt")
async def post_stt(audio: UploadFile = File(...), language: str = Form("te")):
    data = await audio.read(stt.MAX_BYTES + 1)
    if not data:
        return _error(400, "empty_audio")
    if len(data) > stt.MAX_BYTES:
        return _error(413, "audio_too_long")
    try:
        # The Sarvam call blocks (up to 15 s): off the event loop, or every visitor waits.
        out = await run_in_threadpool(stt.transcribe, data, audio.filename or "audio.webm", audio.content_type or "audio/webm", language)
    except KeyNotSet:
        return _error(503, "key_not_set")
    except ProviderError:
        return _error(502, "provider_failed")
    return JSONResponse({**out, "provider": "sarvam"}, headers=NO_STORE)


class TtsIn(BaseModel):
    text: str = Field(min_length=1, max_length=tts.MAX_CHARS)
    language: str = "te"


@router.post("/tts")
def post_tts(body: TtsIn):
    try:
        audio = tts.synthesize(body.text, body.language)
    except KeyNotSet:
        return _error(503, "key_not_set")
    except ProviderError:
        return _error(502, "provider_failed")
    return Response(content=audio, media_type=tts.MEDIA_TYPE, headers=NO_STORE)
