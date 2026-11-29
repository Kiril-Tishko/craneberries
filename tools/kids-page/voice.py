#!/usr/bin/env python3
"""Record every line of <work-dir>/phrases.json into one file (page/audio/all.wav) and write the AUDIO map
(<work-dir>/audio-map.js: text -> ["all", start, length]).
  python3 tools/kids-page/voice.py <work-dir> <kokoro model dir>   (kokoro-v1.0.int8.onnx + voices-v1.0.bin)"""
import json, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
D, M = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
k = Kokoro(M + 'kokoro-v1.0.int8.onnx', M + 'voices-v1.0.bin')
lines = json.load(open(D + 'phrases.json'))
parts, amap, t, sr0, gap = [], {}, 0.1, None, None
for text in lines:
    samples, sr = k.create(text.replace('…', ' '), voice='af_heart', speed=0.9, lang='en-us')
    sr0 = sr0 or sr
    if gap is None:
        gap = np.zeros(int(sr * 0.1), dtype=np.float32); parts.append(gap); t = 0.1
    samples = samples.astype(np.float32)
    amap[text] = ['all', round(t, 3), round(len(samples) / sr, 3)]
    parts.append(samples); t += len(samples) / sr
    parts.append(np.zeros(int(sr * 0.35), dtype=np.float32)); t += 0.35
sf.write(D + 'page/audio/all.wav', np.concatenate(parts), sr0, subtype='PCM_16')
with open(D + 'audio-map.js', 'w') as f:
    f.write('const AUDIO = ' + json.dumps(amap, ensure_ascii=False, indent=1) + ';')
print(len(amap), 'lines,', round(t, 1), 's')
