"""Record onboarding's spoken lines once, with Sarvam Bulbul, as small MP3s.

    cd backend && SARVAM_API_KEY=... .venv/bin/python scripts/make_voice_pack.py

Writes frontend/public/voice/<lang>/<key>.mp3 and voice/manifest.json, which maps
"<lang>/<key>" to a hash of the exact text recorded. The app plays a clip only if
the line's text still has that hash (voice/useSpeak.ts), so an edited line falls
back to live speech instead of playing old words. Re-run after editing a line.
Same voices and pace as the server (app/providers/tts.py).
"""

from __future__ import annotations

import base64
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.providers.sarvam import bcp47  # noqa: E402
from app.providers.tts import MODEL, PACE, speaker_for  # noqa: E402

I18N = ROOT / "frontend" / "src" / "i18n"
OUT = ROOT / "frontend" / "public" / "voice"
LANGS = ("te", "hi", "en", "ta", "kn", "ml")
KEYS = ("say_langs", "ob_lang_pick", "say_mic", "say_you", "say_practice")


def text_hash(text: str) -> str:
    """FNV-1a (32-bit) over UTF-8, the same as textHash() in useSpeak.ts."""
    h = 0x811C9DC5
    for b in text.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def shrink(path: Path) -> None:
    """Bulbul sends 128 kbps; speech needs far less on a village signal (32 kbps mono)."""
    if not shutil.which("ffmpeg"):
        return
    tmp = path.with_suffix(".tmp.mp3")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(path), "-ac", "1", "-ar", "22050", "-b:a", "32k", str(tmp)], check=True)
    tmp.replace(path)


def main() -> None:
    key = (os.environ.get("SARVAM_API_KEY") or "").strip()
    if not key:
        raise SystemExit("SARVAM_API_KEY is not set")
    from sarvamai import SarvamAI

    client = SarvamAI(api_subscription_key=key)
    manifest_path = OUT / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    for lang in LANGS:
        strings = json.loads((I18N / f"{lang}.json").read_text(encoding="utf-8"))
        for k in KEYS:
            text, name = strings[k], f"{lang}/{k}"
            path = OUT / lang / f"{k}.mp3"
            if manifest.get(name) == text_hash(text) and path.exists():
                continue  # already recorded from this exact text
            res = client.text_to_speech.convert(
                text=text, language_code=bcp47(lang), model=MODEL, speaker=speaker_for(lang),
                pace=PACE, output_audio_codec="mp3",
            )
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(base64.b64decode(res.audios[0]))
            shrink(path)
            manifest[name] = text_hash(text)
            print(f"recorded {name} ({path.stat().st_size // 1024} KB)")
    if "--shrink" in sys.argv:  # re-encode clips recorded before shrink() existed
        for p in OUT.rglob("*.mp3"):
            shrink(p)
    manifest_path.write_text(json.dumps(dict(sorted(manifest.items())), indent=2) + "\n")
    total = sum(p.stat().st_size for p in OUT.rglob("*.mp3"))
    print(f"voice pack: {len(manifest)} clips, {total // 1024} KB")


if __name__ == "__main__":
    main()
