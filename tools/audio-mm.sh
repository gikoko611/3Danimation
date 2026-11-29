#!/usr/bin/env bash
# Burmese narration (edge-tts my-MM voices, espeak-ng fallback) + playful procedural score,
# aligned to the 10-second scene grid of the Myanmar comedy timeline.
set -euo pipefail
cd "$(dirname "$0")/.."

TIMELINE=${TIMELINE:-public/mm-timeline.json}
OUT=${AUDIO_DIR:-out/audio-mm}
rm -rf "$OUT"; mkdir -p "$OUT/mm"
SCENE_SECONDS=10
jq_tl() { node -e "const t=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));$1" "$TIMELINE"; }
DURATION=$(jq_tl "console.log(t.scenes.length*t.sceneSeconds)")
N=$(jq_tl "console.log(t.scenes.length)")
VOICE=${VOICE:-my-MM-ThihaNeural}
ALT_VOICE=${ALT_VOICE:-my-MM-NilarNeural}
RATE=${RATE:-+4%}

TTS_ENGINE=espeak
command -v edge-tts >/dev/null 2>&1 && TTS_ENGINE=edge
echo "[audio] timeline=$TIMELINE scenes=$N duration=${DURATION}s engine=$TTS_ENGINE voice=$VOICE"

for i in $(seq 0 $((N-1))); do
  IDX=$(printf "%02d" "$i")
  TEXT=$(jq_tl "console.log(t.scenes[$i].mm)")
  FILE="$OUT/mm/$IDX.wav"
  ok=0; used=none
  if [ "$TTS_ENGINE" = edge ]; then
    for v in "$VOICE" "$ALT_VOICE"; do
      for attempt in 1 2 3; do
        if edge-tts --voice "$v" --rate="$RATE" --text "$TEXT" --write-media "$OUT/mm/$IDX.mp3" >/dev/null 2>&1 && [ -s "$OUT/mm/$IDX.mp3" ]; then
          if ffmpeg -hide_banner -loglevel error -y -i "$OUT/mm/$IDX.mp3" -ar 48000 -ac 1 \
               -af "highpass=f=80,acompressor=threshold=-16dB:ratio=2.5:attack=10:release=200,loudnorm=I=-16:TP=-1.5:LRA=11" "$FILE"; then
            ok=1; used="edge:$v"; break 2
          fi
        fi
        sleep $((attempt*3))
      done
    done
  fi
  if [ "$ok" = 0 ]; then
    used=espeak-my
    espeak-ng -v my -s 150 -p 45 -a 180 -w "$FILE.raw.wav" "$TEXT" || espeak-ng -v en-us -s 150 -w "$FILE.raw.wav" "scene $i"
    ffmpeg -hide_banner -loglevel error -y -i "$FILE.raw.wav" -ar 48000 -ac 1 \
      -af "highpass=f=90,lowpass=f=9000,acompressor=threshold=-18dB:ratio=3:attack=8:release=180" "$FILE"
    rm -f "$FILE.raw.wav"
  fi
  D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$FILE")
  echo "  scene $IDX [$used] ${D}s"
  if awk "BEGIN{exit !($D > $SCENE_SECONDS - 0.9)}"; then
    echo "  ! scene $IDX too long, time-stretching"
    ffmpeg -hide_banner -loglevel error -y -i "$FILE" -ar 48000 -ac 1 \
      -filter:a "atempo=$(awk "BEGIN{printf \"%.3f\", $D/($SCENE_SECONDS-0.9)}")" "$FILE.tmp.wav"
    mv "$FILE.tmp.wav" "$FILE"
  fi
  sleep 0.3
done

# narration track: each clip delayed to its scene start (+0.55s after the fade-in)
ARGS=(); FILT=""
for i in $(seq 0 $((N-1))); do
  IDX=$(printf "%02d" "$i")
  ARGS+=(-i "$OUT/mm/$IDX.wav")
  MS=$(awk "BEGIN{printf \"%d\", ($i*$SCENE_SECONDS+0.55)*1000}")
  FILT+="[$i:a]adelay=${MS}|${MS},apad[n$i];"
done
MIXIN=""; for i in $(seq 0 $((N-1))); do MIXIN+="[n$i]"; done
ffmpeg -hide_banner -loglevel error -y "${ARGS[@]}" -filter_complex \
  "${FILT}${MIXIN}amix=inputs=${N}:duration=longest:normalize=0,alimiter=limit=0.94,volume=1.3[narr]" \
  -map "[narr]" -t "$DURATION" -ar 48000 -ac 1 "$OUT/narration.wav"
echo "[audio] narration.wav built"

# playful comedy score: bouncy bass pulse (120 bpm) + marimba-like plucks + light shaker
# NOTE: commas inside lavfi expressions must be escaped as \, or ffmpeg exits with code 8.
BASS="aevalsrc=0.25*sin(2*PI*73.42*t)*exp(-6*mod(t\\,0.5))+0.15*sin(2*PI*110*t)*exp(-7*mod(t+0.25\\,0.5)):s=48000:d=${DURATION}"
PLUCK="aevalsrc=0.12*sin(2*PI*523.25*t)*exp(-9*mod(t\\,0.5))+0.09*sin(2*PI*659.25*t)*exp(-10*mod(t+0.125\\,0.25))+0.07*sin(2*PI*783.99*t)*exp(-9*mod(t+0.375\\,0.5)):s=48000:d=${DURATION}"
SHAKER="anoisesrc=color=white:amplitude=0.04:r=48000:d=${DURATION}"
ffmpeg -hide_banner -loglevel error -y \
  -f lavfi -i "$BASS" -f lavfi -i "$PLUCK" -f lavfi -i "$SHAKER" \
  -filter_complex "[0:a]lowpass=f=500[a0];[1:a]lowpass=f=4500,aecho=0.6:0.5:160:0.25[a1];[2:a]highpass=f=6500,tremolo=f=4:d=0.9,volume=0.5[a2];[a0][a1][a2]amix=inputs=3:normalize=0,volume=0.6[score]" \
  -map "[score]" -t "$DURATION" -ar 48000 -ac 1 "$OUT/score.wav"
echo "[audio] score.wav built"

# final mix: narration on top, score ducked
ffmpeg -hide_banner -loglevel error -y -i "$OUT/narration.wav" -i "$OUT/score.wav" -filter_complex \
  "[1:a]volume=0.42[m];[0:a][m]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.95,afade=t=in:st=0:d=1.2,afade=t=out:st=$((DURATION-3)):d=3[a]" \
  -map "[a]" -t "$DURATION" -c:a aac -b:a 192k "$OUT/mix.m4a"
echo "[audio] mix.m4a built"
ffprobe -v error -show_entries format=duration,size -of default=nw=1 "$OUT/mix.m4a"
