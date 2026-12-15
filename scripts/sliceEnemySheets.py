#!/usr/bin/env python3
"""Slice all 12 uploaded 5-row enemy animation folders into 352x256 atlases.

Reads raw row_00..row_04 frames from gemini_generated_image_* directories (leaving all source files untouched)
and outputs into public/assets/sprites/enemies/:
  - <enemy_id>.webp (2816x1280, 8x5 grid of 352x256 cells, anchor at 176, 240)
  - <enemy_id>_portrait.png (128x128 upper-center portrait crop)
  - enemy_sheets.json (manifest v1 describing all 12 animated enemy sheets)

Pure Python 3 + Pillow (no numpy dependency).
"""

from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "sprites" / "enemies"


def resolve_raw_path(rel: str | Path) -> Path:
    p = ROOT / rel
    return p if p.exists() else ROOT / "raw_archive" / rel

CELL_W = 352
CELL_H = 256
COLS = 8
ROWS = 5
ANCHOR_X = 176
ANCHOR_Y = 240
MAX_ART_DIM = 228

BASE_ENEMY_WORLD_H = 11.2

ENEMY_SPECS = [
    {
        "id": "goblin_archer",
        "visualKind": "goblin_archer",
        "name": "Goblin Archer",
        "sourceFolder": "gemini_generated_image_t4og7ot4og7ot4og",
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 7.4,
        "fps": [8, 11, 13, 11, 10],
    },
    {
        "id": "cultist_mage",
        "visualKind": "cultist_mage",
        "name": "Cultist Mage",
        "sourceFolder": "gemini_generated_image_dkir5zdkir5zdkir",
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 8.8,
        "fps": [8, 10, 12, 11, 10],
    },
    {
        "id": "undead_knight",
        "visualKind": "undead_knight",
        "name": "Undead Knight",
        "sourceFolder": "gemini_generated_image_urx30hurx30hurx3",
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 10.2,
        "fps": [8, 10, 12, 11, 10],
    },
    {
        "id": "gargoyle_sentinel",
        "visualKind": "gargoyle_sentinel",
        "name": "Gargoyle Sentinel",
        "sourceFolder": "gemini_generated_image_4trlrx4trlrx4trl",
        "anchorYRows": [232, 232, 232, 232, 240],
        "targetWorldH": 11.4,
        "fps": [9, 11, 13, 11, 10],
    },
    {
        "id": "mire_troll",
        "visualKind": "mire_troll",
        "name": "Ashen Mire-Troll",
        "sourceFolder": "gemini_generated_image_3koyz73koyz73koy",
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 11.8,
        "fps": [8, 10, 12, 11, 10],
    },
    {
        "id": "crystal_toad",
        "visualKind": "crystal_toad",
        "name": "Crystal Bog-Toad",
        "sourceFolder": "gemini_generated_image_ojslpxojslpxojsl",
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 8.6,
        "fps": [8, 10, 12, 11, 10],
    },
    {
        "id": "bone_heron",
        "visualKind": "bone_heron",
        "name": "Wicker Bone-Heron",
        "sourceFolder": "gemini_generated_image_4k7r2e4k7r2e4k7r",
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 9.8,
        "fps": [8, 11, 13, 11, 10],
    },
    {
        "id": "blood_worm_swarm",
        "visualKind": "blood_worm_swarm",
        "name": "Crimson Leech-Swarm",
        "sourceFolder": "gemini_generated_image_laeflnlaeflnlaef",
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 8.2,
        "fps": [9, 10, 12, 11, 10],
    },
    {
        "id": "hellfire_lantern",
        "visualKind": "hellfire_lantern",
        "name": "Hellfire Lantern",
        "sourceFolder": "gemini_generated_image_ja361bja361bja36",
        "anchorYRows": [214, 214, 214, 214, 240],
        "targetWorldH": 8.4,
        "fps": [9, 11, 13, 11, 10],
    },
    {
        "id": "flameskull",
        "visualKind": "flameskull",
        "name": "Ossuary Flameskull",
        "sourceFolder": "gemini_generated_image_ajyqdoajyqdoajyq",
        "anchorYRows": [210, 210, 210, 210, 240],
        "targetWorldH": 7.2,
        "fps": [9, 11, 13, 11, 10],
    },
    {
        "id": "boss_dreadlord",
        "visualKind": "boss_dreadlord",
        "name": "Malakor, Ossuary Dread-Lord",
        "sourceFolder": "gemini_generated_image_doj30vdoj30vdoj3",
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 15.2,
        "fps": [8, 10, 12, 11, 10],
    },
    {
        "id": "tomb_crab",
        "visualKind": "tomb_crab",
        "name": "Ossuary Shell-Crab",
        "sourceFolder": "gemini_generated_image_ge3un3ge3un3ge3u",
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 8.8,
        "fps": [8, 10, 12, 11, 10],
    },
    {
        "id": "blight_beetle",
        "visualKind": "blight_beetle",
        "name": "Blight Acid-Beetle",
        "sourceFolder": "gemini_generated_image_lldmonlldmonlldm",
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 7.6,
        "fps": [8, 10, 12, 11, 10],
    },
    {
        "id": "candle_moth",
        "visualKind": "candle_moth",
        "name": "Cinder Candle-Moth",
        "sourceFolder": "gemini_generated_image_rnvjakrnvjakrnvj",
        "anchorYRows": [214, 214, 214, 214, 240],
        "targetWorldH": 8.2,
        "fps": [9, 11, 12, 11, 10],
    },
]


def clean_enemy_frame(im: Image.Image) -> Image.Image:
    """Clear stray low-alpha dust (a <= 12) while preserving crisp pixel outlines."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a <= 12:
                px[x, y] = (0, 0, 0, 0)
    return rgba


def split_lldmon_attack_frame(im: Image.Image) -> list[Image.Image]:
    """Split diagonal acid-arc overlap in gemini_generated_image_lldmonlldmonlldm/row_02/frame_03.png."""
    w, h = im.size
    px = im.load()
    left = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    right = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    lpx = left.load()
    rpx = right.load()
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            if p[3] <= 20:
                continue
            if x < 354 or (y < 73 and x < 545):
                lpx[x, y] = p
            elif x >= 354 and y >= 73:
                rpx[x, y] = p
    out: list[Image.Image] = []
    for part in (left, right):
        bbox = part.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
        if bbox:
            out.append(part.crop(bbox))
    return out or [im]


def split_wide_enemy_frame(im: Image.Image, folder_name: str = "", row_idx: int = -1, file_name: str = "") -> list[Image.Image]:
    """Split horizontally fused animation frames (e.g., gargoyle_sentinel row_02 frame_03)."""
    if folder_name == "gemini_generated_image_lldmonlldmonlldm" and row_idx == 2 and file_name == "frame_03.png":
        return split_lldmon_attack_frame(im)
    w, h = im.size
    if not (w > 460 and w > h * 1.45):
        return [im]
    k = max(2, round(w / 320.0))
    alpha = im.getchannel("A")
    px = alpha.load()
    cols = [sum(1 for y in range(h) if px[x, y] > 20) for x in range(w)]
    cuts = [0]
    for i in range(1, k):
        ideal = int(round(i * w / k))
        lo = max(cuts[-1] + 20, int(round(ideal - w * 0.18 / k)))
        hi = min(w - 20, int(round(ideal + w * 0.18 / k)))
        if lo >= hi:
            cuts.append(ideal)
        else:
            best = min(range(lo, hi), key=lambda c: cols[c])
            cuts.append(best)
    cuts.append(w)
    out: list[Image.Image] = []
    for a, b in zip(cuts[:-1], cuts[1:]):
        part = im.crop((a, 0, b, h))
        bbox = part.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
        if bbox:
            out.append(part.crop(bbox))
    return out or [im]


def filter_and_sample_row(folder: Path, row_idx: int) -> list[Image.Image]:
    row_dir = folder / f"row_{row_idx:02d}"
    files = sorted(row_dir.glob("frame_*.png"))
    assert files, f"Missing frames in {row_dir}"

    raw: list[tuple[Image.Image, int]] = []
    for f in files:
        im = Image.open(f).convert("RGBA")
        for piece in split_wide_enemy_frame(im, folder.name, row_idx, f.name):
            nz = sum(piece.getchannel("A").histogram()[21:])
            raw.append((piece, nz))

    peak_nz = max(x[1] for x in raw)
    if row_idx == 4:
        thresh = max(250, int(peak_nz * 0.02))
        min_dim = 24
    else:
        thresh = max(800, int(peak_nz * 0.12))
        min_dim = 48

    kept = [im for im, nz in raw if nz >= thresh and min(im.size) >= min_dim]
    if not kept:
        kept = [max(raw, key=lambda x: x[1])[0]]

    if len(kept) > COLS:
        m = len(kept)
        idxs = [int(round(i * (m - 1) / float(COLS - 1))) for i in range(COLS)]
        kept = [kept[i] for i in idxs]

    return [clean_enemy_frame(im) for im in kept]


def build_portrait(frame0: Image.Image, out_path: Path) -> None:
    bbox = frame0.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
    cropped = frame0.crop(bbox) if bbox else frame0
    cw, ch = cropped.size
    # Focus square on upper-center 75% for tall enemies, full height for wide beasts
    side = min(cw, ch) if cw > ch * 1.2 else max(1, min(cw, int(round(ch * 0.78))))
    x0 = max(0, (cw - side) // 2)
    y0 = 0
    square = cropped.crop((x0, y0, x0 + side, min(ch, y0 + side)))
    if square.size[0] != square.size[1]:
        s = max(square.size)
        pad = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        pad.paste(square, ((s - square.size[0]) // 2, (s - square.size[1]) // 2), square)
        square = pad
    portrait = square.resize((128, 128), Image.Resampling.LANCZOS)
    portrait.save(out_path, format="PNG")


def build_enemy_sheet(spec: dict) -> dict:
    folder = resolve_raw_path(spec["sourceFolder"])
    assert folder.exists(), f"Missing enemy folder: {folder}"

    row_frames = [filter_and_sample_row(folder, r) for r in range(ROWS)]
    max_dim = max(
        max(im.size[0], im.size[1])
        for frames in row_frames
        for im in frames
    )
    scale = min(1.0, float(MAX_ART_DIM) / float(max(max_dim, 1)))

    atlas = Image.new("RGBA", (CELL_W * COLS, CELL_H * ROWS), (0, 0, 0, 0))
    anchor_y_rows: list[int] = spec["anchorYRows"]

    for r, frames in enumerate(row_frames):
        ay = anchor_y_rows[r]
        for c, im in enumerate(frames):
            if scale < 0.999:
                sw = max(1, round(im.size[0] * scale))
                sh = max(1, round(im.size[1] * scale))
                scaled = im.resize((sw, sh), Image.Resampling.LANCZOS)
            else:
                scaled = im
            fw, fh = scaled.size
            dx = c * CELL_W + (CELL_W - fw) // 2
            dy = r * CELL_H + max(4, ay - fh)
            atlas.paste(scaled, (dx, dy), scaled)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sheet_name = f"{spec['id']}.webp"
    portrait_name = f"{spec['id']}_portrait.png"
    sheet_path = OUT_DIR / sheet_name
    portrait_path = OUT_DIR / portrait_name

    atlas.save(sheet_path, format="WEBP", quality=90, method=4)
    build_portrait(row_frames[0][0], portrait_path)

    fps_list: list[int] = spec["fps"]
    idle_frames = list(range(len(row_frames[0])))
    walk_frames = list(range(len(row_frames[1])))
    atk_frames = list(range(len(row_frames[2])))
    hurt_frames = list(range(len(row_frames[3])))
    death_frames = list(range(len(row_frames[4])))

    clips = [
        {
            "id": "idle",
            "label": "Idle",
            "row": 0,
            "allFrames": idle_frames,
            "recommendedFrames": idle_frames,
            "defaultFps": fps_list[0],
            "loop": "loop",
        },
        {
            "id": "walk",
            "label": "Walk",
            "row": 1,
            "allFrames": walk_frames,
            "recommendedFrames": walk_frames,
            "defaultFps": fps_list[1],
            "loop": "loop",
        },
        {
            "id": "attack",
            "label": "Attack",
            "row": 2,
            "allFrames": atk_frames,
            "recommendedFrames": atk_frames,
            "defaultFps": fps_list[2],
            "loop": "once",
        },
        {
            "id": "cast",
            "label": "Cast",
            "row": 2,
            "allFrames": atk_frames,
            "recommendedFrames": atk_frames,
            "defaultFps": fps_list[2],
            "loop": "once",
        },
        {
            "id": "hurt",
            "label": "Hurt",
            "row": 3,
            "allFrames": hurt_frames,
            "recommendedFrames": hurt_frames,
            "defaultFps": fps_list[3],
            "loop": "once",
        },
        {
            "id": "death",
            "label": "Death",
            "row": 4,
            "allFrames": death_frames,
            "recommendedFrames": death_frames,
            "defaultFps": fps_list[4],
            "loop": "once",
        },
    ]

    idle_cell = atlas.crop((0, 0, CELL_W, CELL_H))
    idle_bbox = idle_cell.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
    idle_h = (idle_bbox[3] - idle_bbox[1]) if idle_bbox else CELL_H
    boss_mul = 1.15 if spec["id"].startswith("boss_") else 1.0
    target_world_h = float(spec["targetWorldH"])
    display_scale = round(target_world_h / ((idle_h / float(CELL_H)) * BASE_ENEMY_WORLD_H * boss_mul), 3)
    standing_height = round(target_world_h + 0.6, 2)
    verified_world_h = (idle_h / float(CELL_H)) * BASE_ENEMY_WORLD_H * boss_mul * display_scale

    counts = [len(f) for f in row_frames]
    size_kb = sheet_path.stat().st_size / 1024.0
    print(
        f"Sliced {spec['id']:18s} <- {spec['sourceFolder']} | "
        f"rows={counts} idle_h={idle_h:3d}px disp={display_scale:.3f} worldH={verified_world_h:.2f} ({size_kb:5.1f} KB)"
    )

    return {
        "id": spec["id"],
        "visualKind": spec["visualKind"],
        "name": spec["name"],
        "sourceFolder": spec["sourceFolder"],
        "imageUrl": f"./assets/sprites/enemies/{sheet_name}",
        "portraitUrl": f"./assets/sprites/enemies/{portrait_name}",
        "cols": COLS,
        "rows": ROWS,
        "displayScale": display_scale,
        "standingHeight": standing_height,
        "clips": clips,
    }


def main() -> None:
    sheets = [build_enemy_sheet(s) for s in ENEMY_SPECS]
    manifest = {
        "version": 1,
        "cellWidth": CELL_W,
        "cellHeight": CELL_H,
        "cols": COLS,
        "rows": ROWS,
        "anchorX": ANCHOR_X,
        "anchorY": ANCHOR_Y,
        "sheets": sheets,
    }
    manifest_path = OUT_DIR / "enemy_sheets.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    total_mb = sum(p.stat().st_size for p in OUT_DIR.iterdir() if p.is_file()) / (1024.0 * 1024.0)
    print(f"Wrote enemy manifest: {manifest_path.relative_to(ROOT)} ({len(sheets)} sheets, {total_mb:.2f} MB total)")


if __name__ == "__main__":
    main()
