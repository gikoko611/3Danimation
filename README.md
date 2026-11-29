# G.I Ko Ko 3D cinematic films

Headless three.js films rendered on GitHub Actions to MP4.

| Branch | Film | Format |
|---|---|---|
| `main` | The Light We Build / The Salty Sausage | 854x480, 5 min, English VO + Myanmar subs |
| `gta6-vice-city` | GTA 6: Vice City Chaos | 480x854, 5 min |
| `myanmar-3d-funny-3min` | မုန့်ဟင်းခါး ခိုးသူ (The Mohinga Heist) | **1080x1920 (9:16), 3 min, Burmese VO + subs** |

## Render the Myanmar comedy

1. Open **Actions → Render Myanmar 3D Comedy (3 min, 9:16) → Run workflow** on branch `myanmar-3d-funny-3min` (it also runs on every push to that branch).
2. Wait ~40-70 min (18 scenes x 10 s x 24 fps = 4,320 frames at 1080x1920 on a CPU runner).
3. Download the artifact **Mohinga-Heist-MP4-1080x1920** (MP4 + SRT) or **Mohinga-Heist-Full-Package** (video + project source).

Quick test: run the workflow with `smoke_frames = 48` (2 seconds).

Local:

```bash
npm install && npx puppeteer browsers install chrome
pip install edge-tts
bash tools/audio-mm.sh
FILM=mm-timeline.json node tools/render.mjs
ffmpeg -i out/silent-mm.mp4 -i out/audio-mm/mix.m4a -c:v copy -c:a aac -shortest film.mp4
```
