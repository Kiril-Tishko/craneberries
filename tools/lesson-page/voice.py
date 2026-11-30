#!/usr/bin/env python3
"""Record every line of a lesson page with the Kokoro voice.

  node tools/lesson-page/extract.js <content.js> > phrases.json
  python3 tools/lesson-page/voice.py phrases.json <model-dir> <out-dir> <audio-map.json> [prefix] [set]

[set] = which recording (Nov 29): f (default: the woman reads the learner's lines, Michael the others), m (swapped:
Michael reads the learner's lines, the woman the others), fs / ms = the same, slow.

How (Nov 29, after he listened to the tests):
- Always recorded at the normal speed (0.9). Kokoro's own slow speed warps words and muddies the start, so a slow clip
  is the normal one stretched afterwards (ffmpeg rubberband, short window: "less echo", his pick), to 0.8.
- A short silence before and after every clip, with a 6 ms fade: phones and browsers clip the first moment of a sound.
- The full model (kokoro-v1.0.onnx) when it is in <model-dir>, else kokoro-v1.0.int8.onnx; both from the kokoro-onnx
  GitHub release model-files-v1.0, with voices-v1.0.bin. Needs `pip install kokoro-onnx soundfile`, and ffmpeg with
  rubberband.
- Michael overdoes the American tap t ("meeting" came out like "miring"): in his lines it is said as a d ("mee-ding"),
  except in gotta, which the teacher teaches with that tap. "live" is the verb /lɪv/ unless plainly the adjective.
- Every clip is checked with speech recognition (faster-whisper, small model; skipped if it isn't installed): when a
  word is missing or different, the clip is recorded again with the other model, then (a man's line) with Eric, and
  if it still fails it is kept and listed in <out-dir>/../voice-check.json for the teacher.
Clips are mp3, published next to the page under [prefix]."""
import json, re, sys, hashlib, subprocess, pathlib, os
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
phrases, model, outdir, mapfile = sys.argv[1:5]
prefix = sys.argv[5] if len(sys.argv) > 5 else 'audio'
SET = sys.argv[6] if len(sys.argv) > 6 else 'f'
SLOW = SET.endswith('s')
WOMAN, MAN, MAN2 = "af_heart", "am_michael", "am_eric"
VOICE = {"me": WOMAN, "them": MAN} if SET[0] == 'f' else {"me": MAN, "them": WOMAN}
MODELS = [m for m in ("kokoro-v1.0.onnx", "kokoro-v1.0.int8.onnx") if os.path.exists(f"{model}/{m}")]
K = {}
def kok(m):
    if m not in K: K[m] = Kokoro(f"{model}/{m}", f"{model}/voices-v1.0.bin")
    return K[m]

def spoken(t):
    t = t.replace("’", "'")
    t = re.sub("[\U0001F000-\U0001FAFF☀-➿⬀-⯿️‍]", "", t).strip()   # an emoji is not read out (Nov 27)
    t = re.sub(r"\bOK\b", "okay", t)
    t = re.sub(r"\b(\d{1,2}) a\.m\.", r"\1 a m", t); t = re.sub(r"\b(\d{1,2}) p\.m\.", r"\1 p m", t)
    t = re.sub(r"(\d+) cm\b", lambda m: m.group(1) + (" centimeter" if m.group(1) == "1" else " centimeters"), t); t = re.sub(r"\binseam\b", "in seam", t)
    return t
# Kokoro reads "Does he live here?" and a lone "live" like live music (/laɪv/; Nov 25, "it says completely different
# live for no reason"). Lessons need the verb, so "live" is said /lɪv/ unless it is plainly the adjective.
LIVE_ADJ = re.compile(r"\blive\s+(music|show|shows|stream|streams|concert|event|band|tv|broadcast|performance|audience|game|games|video|chat|wire)\b"
                      r"|\b(go|goes|going|went|is|are|was|were|be|been|we're|it's|you're|they're|i'm)\s+live\b", re.I)
def phonemes(k, t, voice):
    ph = k.tokenizer.phonemize(t, "en-us")
    if re.search(r"\blive\b", t, re.I) and not LIVE_ADJ.search(t):
        ph = re.sub(r"(?<!\S)l([ˈˌ]?)aɪv(?=[\s?.!,;:]|$)", r"l\1ɪv", ph)
    if voice == MAN:
        keep = re.findall(r"ɡˈɑː?ɾə", ph)                       # gotta keeps its tap
        ph = re.sub(r"ɡˈɑː?ɾə", "\0", ph).replace("ɾ", "d")
        for g in keep: ph = ph.replace("\0", g, 1)
    return ph
def tts(text, voice, m):
    k = kok(m); t = spoken(text)
    s, sr = k.create(phonemes(k, t, voice), voice=voice, speed=0.9, lang="en-us", is_phonemes=True)
    return s.astype(np.float32), sr
def finish(s, sr, wav):
    if SLOW:
        sf.write(wav, s, sr)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af",
                        "rubberband=tempo=0.889:window=short:formant=preserved:pitchq=quality", wav + ".s.wav"], check=True)
        s = sf.read(wav + ".s.wav", dtype="float32")[0]; pathlib.Path(wav + ".s.wav").unlink()
    s = s.copy(); f = int(sr * 0.006); s[:f] *= np.linspace(0, 1, f); s[-f:] *= np.linspace(1, 0, f)
    return np.concatenate([np.zeros(int(sr * 0.15), np.float32), s, np.zeros(int(sr * 0.2), np.float32)])

# Speech-recognition check: every word of three letters or more must be heard as written.
try:
    from faster_whisper import WhisperModel
    ASR = WhisperModel("Systran/faster-whisper-small", device="cpu", compute_type="int8")
except Exception as e:
    ASR = None; print("no speech-recognition check:", e)
_ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
_TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()
NUM = {str(n): _ONES[n] for n in range(20)} | {str(20 + 10 * k): t for k, t in enumerate(_TENS)}
def norm(t):
    t = spoken(t).lower().replace("’", "'")
    return [w.strip("'") for w in re.sub(r"[^a-z0-9' ]+", " ", t).split()]
def missing(text, s, sr, wav):
    if ASR is None: return []
    sf.write(wav, s, sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ar", "16000", "-ac", "1", wav + ".16.wav"], check=True)
    a = sf.read(wav + ".16.wav", dtype="float32")[0]; pathlib.Path(wav + ".16.wav").unlink()
    segs, _ = ASR.transcribe(a, language="en", beam_size=5)
    heard = set(norm(" ".join(g.text for g in segs)))
    heard |= {NUM[w] for w in heard if w in NUM}   # the recognizer writes "at 10" for "at ten"
    return [w for w in norm(text) if len(w) >= 3 and w.isalpha() and w not in heard]

out, flagged = {}, []
pathlib.Path(outdir).mkdir(parents=True, exist_ok=True)
for text, who in json.load(open(phrases)):
    if len(text) < 3: continue
    name = re.sub(r"[^a-z0-9]+", "-", text.lower().replace("’", "")).strip("-")[:40] + "-" + hashlib.md5(text.encode()).hexdigest()[:4]
    wav = f"{outdir}/{name}.wav"; voice = VOICE[who]
    tries = [(voice, m) for m in MODELS] + ([(MAN2, MODELS[0])] if voice == MAN else [])
    first = None
    for v, m in tries:
        s, sr = tts(text, v, m)
        miss = missing(text, s, sr, wav)
        if first is None: first = (s, sr, miss, v, m)
        if not miss: break
    else:
        s, sr, miss, v, m = first
        flagged.append({"text": text, "set": SET, "voice": v, "not_heard": miss})
    sf.write(wav, finish(s, sr, wav), sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ac", "1", "-b:a", "64k", f"{outdir}/{name}.mp3"], check=True)
    pathlib.Path(wav).unlink()
    out[text] = f"{prefix}/{name}.mp3"
json.dump(out, open(mapfile, "w"), ensure_ascii=False)
if flagged:
    log = pathlib.Path(outdir).parent / "voice-check.json"
    old = json.loads(log.read_text()) if log.exists() else []
    log.write_text(json.dumps(old + flagged, ensure_ascii=False, indent=1))
print(len(out), "clips;", len(flagged), "not heard right (voice-check.json)")
