#!/usr/bin/env python3
"""Build one lesson page end to end.

  python3 tools/lesson-page/prep.py <content.js> "<Title>" <work-dir> [model-dir] [--voices] [--fast]

<work-dir> (outside the repo: it holds student material) gets page.html, audio/*.mp3, audio-map.json and
files.json. Clips recorded on an earlier run are reused; only new lines are recorded. Publish page.html with
the Artifact tool, `root: <work-dir>` and `files` = the list in files.json. Then run qa.js on it.

[model-dir] (default: $KOKORO_DIR or <work-dir>/../tts-model) holds the two Kokoro files, see voice.py.

--fast (Nov 30, his wish: "I want to see the lesson right away … and after that, you can add the audio"): records
nothing, so the page is ready in seconds; lines recorded on an earlier run keep their sound, the others use the browser's
voice until the sound version replaces this one (run prep.py again without --fast, then publish again). It leaves
<work-dir>/fast.json, which tells qa.js that missing recordings are expected; the full run removes it."""
import json, os, pathlib, subprocess, sys
here = pathlib.Path(__file__).parent
# --voices (Nov 29, his wish): also record the woman slow (audio-fs/), a man (audio-m/) and a man slow (audio-ms/), so the
# student can pick Woman / Man / Mixed and Normal / Slow in the ☰ menu. Same file names in every folder.
VOICES = '--voices' in sys.argv
FAST = '--fast' in sys.argv
args = [a for a in sys.argv[1:] if a not in ('--voices', '--fast')]
content, title, work = args[0], args[1], pathlib.Path(args[2])
model = args[3] if len(args) > 3 else os.environ.get('KOKORO_DIR', str(work.parent / 'tts-model'))
(work / 'audio').mkdir(parents=True, exist_ok=True)
lines = json.loads(subprocess.run(['node', str(here / 'extract.js'), content], capture_output=True, text=True, check=True).stdout)
lines = [[t, who] for t, who in lines if len(t) >= 3]
mapf, whof = work / 'audio-map.json', work / 'voices.json'
amap = json.loads(mapf.read_text()) if mapf.exists() else {}
voices = json.loads(whof.read_text()) if whof.exists() else {}
have = lambda t, who: t in amap and voices.get(t) == who and (work / amap[t]).exists()
new = [[t, who] for t, who in lines if not have(t, who)]
print(len(lines), 'lines;', len(lines) - len(new), 'already recorded;', len(new), 'to record')
if new and not FAST:
    todo = work / 'to-record.json'
    todo.write_text(json.dumps(new, ensure_ascii=False))
    subprocess.run([sys.executable, str(here / 'voice.py'), str(todo), model, str(work / 'audio'), str(work / 'new-map.json'), 'audio'], check=True)
    amap.update(json.loads((work / 'new-map.json').read_text()))
    voices.update({t: who for t, who in new})
used = {t: amap[t] for t, who in lines if not FAST or have(t, who)}
mapf.write_text(json.dumps(amap, ensure_ascii=False))
whof.write_text(json.dumps(voices, ensure_ascii=False))
(work / 'used-map.json').write_text(json.dumps(used, ensure_ascii=False))
sets, extra = [], []
if VOICES and not FAST:
    for st in ('fs', 'm', 'ms'):
        want = [[t, who] for t, who in lines if not (work / used[t].replace('audio/', f'audio-{st}/', 1)).exists()]
        if want:
            todo = work / 'to-record.json'
            todo.write_text(json.dumps(want, ensure_ascii=False))
            subprocess.run([sys.executable, str(here / 'voice.py'), str(todo), model, str(work / f'audio-{st}'), str(work / 'set-map.json'), f'audio-{st}', st], check=True)
        print(st, len(lines) - len(want), 'already recorded;', len(want), 'recorded')
        sets.append(st)
        extra += [used[t].replace('audio/', f'audio-{st}/', 1) for t, _ in lines]
subprocess.run([sys.executable, str(here / 'build.py'), content, str(work / 'used-map.json'), title, str(work / 'page.html'), json.dumps(sets)], check=True)
# Picture files (Dec 26): build.py copied them into <work-dir>/pics/ and listed them in pics.json; files.json takes them
# too, so the student site gets them (add-lesson.pl copies what files.json lists).
pics = json.loads((work / 'pics.json').read_text())
files = [{'path': p} for p in sorted(set(used.values()) | set(extra) | set(pics))]
(work / 'files.json').write_text(json.dumps(files))
missing = [f['path'] for f in files if not (work / f['path']).exists()]
print(len(files), 'clips; missing:', missing)
if FAST:
    wait = len([t for t, _ in lines if t not in used])
    (work / 'fast.json').write_text(json.dumps({'waiting': wait}))
    print(f'fast build: {wait} lines wait for their recording (browser voice until then)')
elif (work / 'fast.json').exists():
    (work / 'fast.json').unlink()
