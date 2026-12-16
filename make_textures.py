"""Procedural facade texture atlases (8 bays x 8 floors, 4 m cells -> 32 m tile). Run with system python3 (PIL).
Each atlas = base colour PNG + emissive PNG (lit windows). Spandrel sits at the bottom of every floor cell."""
import random, os
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "textures")
CS, N = 128, 8

def clamp(v): return max(0, min(255, int(v)))

def atlas(name, glass, lit_p, resid=False, seed=1, frame=(26, 30, 36), spand=(36, 42, 50), warm_only=False, mull=True):
    rnd = random.Random(seed)
    base = Image.new("RGB", (CS * N, CS * N), frame)
    emit = Image.new("RGB", (CS * N, CS * N), (0, 0, 0))
    db, de = ImageDraw.Draw(base), ImageDraw.Draw(emit)
    refl = Image.new("RGBA", base.size, (0, 0, 0, 0)); dr = ImageDraw.Draw(refl)
    for r in range(N):
        for c in range(N):
            x0, y0 = c * CS, r * CS
            sp = int(CS * (0.30 if resid else 0.26))
            db.rectangle([x0, y0 + CS - sp, x0 + CS - 1, y0 + CS - 1], fill=tuple(clamp(s + rnd.randint(-4, 4)) for s in spand))
            wins = [(x0 + 8, x0 + CS - 8)]
            if resid:
                wins = [(x0 + 8, x0 + int(CS * 0.52)), (x0 + int(CS * 0.58), x0 + CS - 8)]
            for (wx0, wx1) in wins:
                gy0, gy1 = y0 + 6, y0 + CS - sp - 4
                k = rnd.uniform(0.75, 1.2)
                for yy in range(gy0, gy1):
                    g = 1.25 - 0.55 * (yy - gy0) / max(1, gy1 - gy0)
                    db.line([(wx0, yy), (wx1, yy)], fill=tuple(clamp(ch * k * g) for ch in glass))
                # diagonal sky-reflection streak (varies per pane)
                if rnd.random() < 0.55:
                    sx = wx0 + rnd.randint(-10, (wx1 - wx0) // 2); w_ = rnd.randint(8, 22)
                    dr.polygon([(sx, gy1), (sx + w_, gy1), (sx + w_ + 26, gy0), (sx + 26, gy0)], fill=(200, 220, 255, rnd.randint(14, 38)))
                db.line([(wx0, gy0), (wx1, gy0)], fill=tuple(clamp(c * 0.55) for c in glass))
                if rnd.random() < lit_p:
                    warm = rnd.choice([(255, 186, 104), (255, 204, 140), (255, 170, 90), (255, 222, 170)])
                    col = warm if (warm_only or rnd.random() < 0.78) else (176, 210, 255)
                    b = rnd.uniform(0.32, 0.85)
                    cov = gy0 if rnd.random() > 0.4 else gy0 + int((gy1 - gy0) * rnd.uniform(0.2, 0.5))
                    for yy in range(cov, gy1):                       # brighter near the ceiling, falling off to the floor
                        g = 1.15 - 0.55 * (yy - cov) / max(1, gy1 - cov)
                        de.line([(wx0, yy), (wx1, yy)], fill=tuple(clamp(ch * b * g) for ch in col))
                    if rnd.random() < 0.3:                           # curtain / furniture silhouette
                        cx = rnd.randint(wx0 + 4, max(wx0 + 5, wx1 - 10))
                        de.rectangle([cx, gy0 + (gy1 - gy0) // 3, cx + rnd.randint(4, 9), gy1], fill=(0, 0, 0))
                    for yy in range(gy0, cov, 7):
                        db.line([(wx0, yy), (wx1, yy)], fill=(150, 146, 136))
            if mull and not resid:
                db.line([(x0 + CS // 2, y0 + 6), (x0 + CS // 2, y0 + CS - sp - 4)], fill=frame, width=3)
    base = Image.alpha_composite(base.convert("RGBA"), refl).convert("RGB")
    emit = emit.filter(ImageFilter.GaussianBlur(1.2))                  # soft glow edges
    base.save(os.path.join(OUT, f"{name}_base.png"))
    emit.save(os.path.join(OUT, f"{name}_emit.png"))

atlas("tex_glass_blue",     (34, 62, 92), 0.16, seed=11)
atlas("tex_glass_teal",     (26, 70, 78), 0.15, seed=22)
atlas("tex_glass_graphite", (44, 50, 60), 0.14, seed=33, frame=(20, 22, 26))
atlas("tex_residential",    (52, 68, 84), 0.30, resid=True, seed=44, warm_only=True, frame=(46, 48, 52), spand=(78, 80, 84))
print(sorted(os.listdir(OUT)))
