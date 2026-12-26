#!/usr/bin/env python3
"""Build a lesson page: python3 tools/lesson-page/build.py <content.js> <audio-map.json|-> "<Title>" <out.html>

content.js defines `const P = ...; const R = ...; const SECTIONS = [...]` (see CLAUDE.md, "Lesson pages").
audio-map.json maps each English line to its clip path (made by voice.py); "-" builds without audio."""
import json, re, shutil, sys, pathlib
here = pathlib.Path(__file__).parent
content, amap, title, out = sys.argv[1:5]
sets = sys.argv[5] if len(sys.argv) > 5 else '[]'   # other recordings of the lines, e.g. '["fs","m","ms"]' (engine: AUDIO_SETS)
s = (here / 'engine.html').read_text()
s = s.replace('/*CONTENT*/', pathlib.Path(content).read_text())
s = s.replace('/*AUDIO*/{}', json.dumps({} if amap == '-' else json.load(open(amap)), ensure_ascii=False))
s = s.replace('/*TITLE*/', title)
s = s.replace('/*AUDIOSETS*/[]', sets)
pathlib.Path(out).write_text(s)
print('wrote', out)
# Picture files (Dec 26: comics from his Gemini chats): a screen's pic can be a file name ('this-cat.jpg'), found next to
# content.js or in tools/pics. Copied into pics/ beside the page (the engine shows pics/<name>) and listed in pics.json.
outdir, pics = pathlib.Path(out).parent, []
for name in sorted(set(re.findall(r'''['"]([\w.-]+\.(?:jpe?g|png|webp|gif))['"]''', pathlib.Path(content).read_text(), re.I))):
    src = next((d / name for d in (pathlib.Path(content).resolve().parent, here.parent / 'pics') if (d / name).is_file()), None)
    if not src: sys.exit(f'picture not found: {name} (put it next to {content} or in tools/pics)')
    (outdir / 'pics').mkdir(exist_ok=True)
    shutil.copyfile(src, outdir / 'pics' / name)
    pics.append(f'pics/{name}')
(outdir / 'pics.json').write_text(json.dumps(pics))
if pics: print(len(pics), 'pictures:', ', '.join(pics))
