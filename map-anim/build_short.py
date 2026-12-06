"""
Build a short vertical (9:16) 2.5D historical-map animation on CI (x86_64).

Uses the historical-map-animation skill engine:
  engine/engine_25d.py   -> sprite extraction + inpaint, sprite motion, callouts, 2.5D camera
  engine/foley_mixer.py  -> procedural situational foley

Art is drawn deterministically with PIL (no external image model needed), so the
render is fully reproducible inside GitHub Actions.
"""
import json
import math
import os
import subprocess
import sys
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "engine"))
import engine_25d as E
import foley_mixer as F

W, H = 720, 1280
FPS = 30
DURATION = 8.0
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(OUT_DIR, exist_ok=True)

PARCHMENT = (181, 159, 120)
OCEAN = (75, 114, 130)
TERRITORY = (22, 55, 145)
INK = (25, 22, 18)

FONT_PATHS = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
]


def load_font(size):
    for p in FONT_PATHS:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def smoothstep(a, b, t):
    t = min(1.0, max(0.0, (t - a) / (b - a))) if b != a else 0.0
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


# ---------------------------------------------------------------- background art
def draw_relief_map():
    """Parchment relief map: ocean, landmass, hill shading, blue territory, label."""
    img = Image.new("RGB", (W, H), OCEAN)
    d = ImageDraw.Draw(img)

    # landmass silhouette (stylised subcontinent)
    land = [
        (95, 210), (250, 150), (420, 175), (560, 250), (640, 400),
        (600, 610), (520, 760), (455, 900), (380, 1030), (300, 1090),
        (215, 1010), (170, 860), (120, 690), (70, 500), (60, 330),
    ]
    d.polygon(land, fill=PARCHMENT, outline=INK, width=4)

    # relief shading from smooth value noise
    rng = np.random.default_rng(7)
    coarse = rng.normal(0, 1, (14, 10))
    norm = (coarse - coarse.min()) / ((np.ptp(coarse)) or 1) * 255
    field = np.array(
        Image.fromarray(norm.astype(np.uint8)).resize((W, H), Image.Resampling.BICUBIC),
        dtype=np.float32,
    )
    field = field - field.mean()

    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).polygon(land, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(2))
    mask_arr = np.array(mask)

    arr = np.array(img).astype(np.float32)
    shade = np.clip(field * 0.55, -38, 38)[..., None]
    arr = np.clip(arr + shade, 0, 255)
    arr[mask_arr < 128] = np.array(OCEAN, dtype=np.float32)
    img = Image.fromarray(arr.astype(np.uint8))

    d = ImageDraw.Draw(img)
    # highlighted territory
    terr = [(250, 400), (400, 360), (500, 470), (470, 640), (330, 690), (240, 560)]
    d.polygon(terr, fill=TERRITORY, outline=(15, 15, 15), width=5)
    d.polygon(land, outline=INK, width=4)

    # ocean ripple lines
    for y in range(150, H, 90):
        d.line([(30, y), (W - 30, y - 18)], fill=(92, 132, 148), width=2)

    # labels
    f_big, f_small = load_font(46), load_font(24)
    d.text((355, 520), "PAGAN", font=f_big, fill=(255, 255, 255), anchor="mm")
    d.text((150, 300), "THE IRRAWADDY", font=f_small, fill=(240, 238, 228))
    d.text((30, 1210), "FIG. 1  -  ANNO 1044", font=f_small, fill=(235, 232, 220))

    # vignette
    vig = Image.new("L", (W, H), 0)
    ImageDraw.Draw(vig).ellipse([-180, -180, W + 180, H + 180], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(120))
    dark = Image.new("RGB", (W, H), (12, 10, 8))
    img = Image.composite(img, dark, vig)
    return img


def draw_character(size=190):
    """Chibi peg-doll: bell-shaped legless pawn body, 1:2 head, dot eyes, gloved hands."""
    s = 4  # supersample
    w = h = size * s
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx = w // 2

    body_top, body_bot = int(h * 0.46), int(h * 0.97)
    d.polygon(
        [(cx - int(w * 0.10), body_top), (cx + int(w * 0.10), body_top),
         (cx + int(w * 0.34), body_bot), (cx - int(w * 0.34), body_bot)],
        fill=(46, 84, 150), outline=(18, 18, 20), width=3 * s,
    )
    d.ellipse([cx - int(w * 0.34), body_bot - int(h * 0.055),
               cx + int(w * 0.34), body_bot + int(h * 0.02)],
              fill=(46, 84, 150), outline=(18, 18, 20), width=3 * s)
    # belt
    d.rectangle([cx - int(w * 0.20), int(h * 0.66), cx + int(w * 0.20), int(h * 0.71)],
                fill=(214, 172, 60), outline=(18, 18, 20), width=2 * s)

    # head (1:2 head-to-body)
    hr = int(w * 0.27)
    hy = int(h * 0.30)
    d.ellipse([cx - hr, hy - hr, cx + hr, hy + hr], fill=(247, 214, 184), outline=(18, 18, 20), width=3 * s)
    # crown / headdress
    d.polygon([(cx - hr, hy - int(hr * 0.55)), (cx - int(hr * 0.45), hy - hr - int(hr * 0.55)),
               (cx, hy - int(hr * 0.75)), (cx + int(hr * 0.45), hy - hr - int(hr * 0.55)),
               (cx + hr, hy - int(hr * 0.55))], fill=(212, 168, 54), outline=(18, 18, 20), width=3 * s)
    # eyes + mouth
    for ex in (-int(hr * 0.40), int(hr * 0.40)):
        d.ellipse([cx + ex - int(hr * 0.10), hy - int(hr * 0.10),
                   cx + ex + int(hr * 0.10), hy + int(hr * 0.10)], fill=(20, 20, 20))
    d.arc([cx - int(hr * 0.22), hy + int(hr * 0.16), cx + int(hr * 0.22), hy + int(hr * 0.46)],
          start=15, end=165, fill=(20, 20, 20), width=3 * s)

    # stick arms with white gloves
    for side in (-1, 1):
        x1 = cx + side * int(w * 0.11)
        x2 = cx + side * int(w * 0.40)
        d.line([(x1, int(h * 0.52)), (x2, int(h * 0.44))], fill=(18, 18, 20), width=4 * s)
        gr = int(w * 0.055)
        d.ellipse([x2 - gr, int(h * 0.44) - gr, x2 + gr, int(h * 0.44) + gr],
                  fill=(252, 252, 252), outline=(18, 18, 20), width=2 * s)

    return im.resize((size, size), Image.Resampling.LANCZOS)


# ------------------------------------------------------------------ foley / audio
def build_foley(path):
    n = int(DURATION * F.SR)
    buf = np.zeros(n, dtype=np.float32)

    def put(t, snd, gain=1.0):
        i = int(t * F.SR)
        m = min(len(snd), n - i)
        if m > 0:
            buf[i:i + m] += snd[:m] * gain

    put(0.05, F.foley_camera_whoosh(), 0.55)
    put(0.55, F.foley_pawn_bounce(), 0.60)
    put(1.60, F.foley_parchment_brush(), 0.35)
    put(2.30, F.foley_pawn_bounce(), 0.45)
    put(3.10, F.foley_cork_pop(), 0.55)
    put(3.35, F.foley_celesta_chime(880.0, 0.6), 0.30)
    put(5.10, F.foley_sword_unsheathe(), 0.35)
    put(6.30, F.foley_camera_whoosh(0.5, 120, 700), 0.45)
    put(6.85, F.foley_somber_bell(2.0, 174.6), 0.40)

    peak = float(np.max(np.abs(buf))) or 1.0
    buf = (buf / peak) * 0.85
    pcm = (buf * 32767).astype(np.int16)
    stereo = np.repeat(pcm[:, None], 2, axis=1)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(F.SR)
        w.writeframes(stereo.tobytes())
    print(f"[foley] {path}  {n} samples  peak={peak:.3f}")


# ----------------------------------------------------------------------- render
def main():
    base = draw_relief_map()
    char = draw_character(190)

    # composite character onto the map, then split it back out + inpaint the map
    composed = base.copy()
    px, py = 300, 700
    composed.paste(char, (px, py), char)
    bbox_norm = [(px - 10) / W, (py - 10) / H, (px + 200) / W, (py + 200) / H]

    bg_img, sprite_img, base_rect = E.extract_sprite_and_inpaint_bg(
        composed, bbox_norm, width=W, height=H
    )
    print(f"[sprite] extracted {sprite_img.size} at {base_rect}, bg inpainted")

    font = load_font(34)
    enc = subprocess.Popen([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "pipe:0",
        "-c:v", "libx264", "-preset", "medium", "-crf", "22",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        os.path.join(OUT_DIR, "silent.mp4"),
    ], stdin=subprocess.PIPE)

    total = int(DURATION * FPS)
    for i in range(total):
        t = i / FPS
        canvas = bg_img.convert("RGBA").copy()

        # independent sprite motion: pop-in, then travel across the map
        pop = E.spring_scale(t - 0.35, 0.45) if t >= 0.35 else 0.0
        dx = lerp(-30, 90, smoothstep(1.2, 6.4, t))
        dy = lerp(0, -34, smoothstep(1.2, 6.4, t))
        bob = 5 * math.sin(t * 6.2)
        E.paste_moving_sprite(canvas, sprite_img, base_rect,
                              dx=dx, dy=dy + bob, scale=pop, angle_deg=3.5 * math.sin(t * 2.1))

        # overhead callout
        if t >= 3.05:
            E.draw_overhead_message(canvas, base_rect[0] + base_rect[2] * 0.5 + dx,
                                    base_rect[1] - 42 + dy, "ANNO 1044",
                                    min(1.0, (t - 3.05) / 0.65), font, style="badge")

        # 2.5D camera: zoom in, drift up, slight tilt, whip blur near the end
        zoom = lerp(1.02, 1.22, smoothstep(0.0, 7.6, t))
        pan_y = lerp(0.02, -0.03, smoothstep(0.0, 7.6, t))
        tilt = 1.2 * smoothstep(2.0, 6.0, t)
        blur = max(0.0, 1.0 - abs(t - 6.30) / 0.22) if abs(t - 6.30) < 0.22 else 0.0
        frame = E.apply_25d_camera(canvas, zoom, 0.0, pan_y, tilt, blur, width=W, height=H)

        enc.stdin.write(frame.convert("RGB").tobytes())
        if i % 60 == 0:
            print(f"[render] frame {i}/{total} t={t:.2f}s", flush=True)

    enc.stdin.close()
    enc.wait()
    if enc.returncode != 0:
        raise SystemExit(f"ffmpeg failed: {enc.returncode}")

    build_foley(os.path.join(OUT_DIR, "foley.wav"))
    final = os.path.join(OUT_DIR, "historical_map_short.mp4")
    subprocess.run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-i", os.path.join(OUT_DIR, "silent.mp4"),
        "-i", os.path.join(OUT_DIR, "foley.wav"),
        "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest",
        "-movflags", "+faststart",
        "-metadata", "title=Pagan 1044 — Historical Map Animation",
        final,
    ], check=True)

    # poster still
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                    "-ss", "4.0", "-i", final, "-frames:v", "1",
                    os.path.join(OUT_DIR, "poster.jpg")], check=True)

    meta = {"duration": DURATION, "fps": FPS, "width": W, "height": H, "frames": total}
    with open(os.path.join(OUT_DIR, "render_meta.json"), "w") as f:
        json.dump(meta, f, indent=2)
    print("[done]", json.dumps(meta))


if __name__ == "__main__":
    main()
