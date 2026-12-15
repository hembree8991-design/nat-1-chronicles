#!/usr/bin/env python3
"""Slice uploaded Artificer sprite sheets into anchor-normalized 256x256 atlases.

Reads the raw RGBA sprite sheets at repo root and writes:
  - public/assets/sprites/artificer/artificer_hammer.png (2048x2304)
  - public/assets/sprites/artificer/artificer_crossbow.png (2048x2304)
  - public/assets/sprites/artificer/artificer_hammer_portrait.png (128x128)
  - public/assets/sprites/artificer/artificer_crossbow_portrait.png (128x128)
  - public/assets/sprites/artificer/artificer_sheets.json

Pure Python 3 + Pillow (no numpy dependency).
"""

from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "sprites" / "artificer"

CELL_W = 256
CELL_H = 256
COLS = 8
ROWS = 9
ANCHOR_X = 128
ANCHOR_Y = 240
GROUNDED_ROWS = {0, 1, 4, 5, 6, 7}


def build_hammer_clips() -> list[dict]:
    return [
        {
            "id": "idle",
            "label": "Idle",
            "row": 0,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 5, 6, 7],
            "defaultFps": 6,
            "loop": "loop",
            "note": "f4 dips 8px shorter than neighbors and shifts head pose; dropping f4 smooths the breathing loop.",
            "presets": [
                {"id": "recommended", "label": "Suggested Trim (No f4)", "frames": [0, 1, 2, 3, 5, 6, 7], "fps": 6},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 6},
                {"id": "subtle", "label": "Subtle 4-Frame", "frames": [0, 1, 5, 6], "fps": 5},
            ],
        },
        {
            "id": "walk",
            "label": "Walk",
            "row": 1,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 4, 5, 7],
            "defaultFps": 9,
            "loop": "loop",
            "note": "f0~f4 and f3~f7 nearly duplicate while f6 snaps stride early. 6-frame [0,1,2,4,5,7] or crisp 4-frame [0,2,5,7] removes choppy stutters.",
            "presets": [
                {"id": "recommended_6", "label": "Suggested 6-Frame", "frames": [0, 1, 2, 4, 5, 7], "fps": 9},
                {"id": "crisp_4", "label": "Crisp 4-Frame", "frames": [0, 2, 5, 7], "fps": 8},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 10},
            ],
        },
        {
            "id": "climb",
            "label": "Climb",
            "row": 2,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 5],
            "defaultFps": 8,
            "loop": "loop",
            "note": "Back-view climb; f6 and f7 nearly freeze on the same hold. Trimming to [0..5] gives an even cycle.",
            "presets": [
                {"id": "recommended", "label": "Suggested Trim (0..5)", "frames": [0, 1, 2, 3, 4, 5], "fps": 8},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 8},
            ],
        },
        {
            "id": "jump",
            "label": "Jump",
            "row": 3,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "defaultFps": 10,
            "loop": "once",
            "note": "Full 8-frame jump arc preserving genuine airborne elevation in f2-f4.",
            "presets": [
                {"id": "all", "label": "Full 8-Frame Arc", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 10},
                {"id": "snappy", "label": "Snappy 6-Frame", "frames": [0, 2, 3, 4, 6, 7], "fps": 10},
            ],
        },
        {
            "id": "cast",
            "label": "Cast / Command",
            "row": 4,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4],
            "defaultFps": 9,
            "loop": "once",
            "note": "f0..f4 show unarmed gauntlet casting; f5..f7 abruptly spawn the hammer & shield. Trim to [0..4] for clean casting.",
            "presets": [
                {"id": "recommended", "label": "Suggested Cast (0..4)", "frames": [0, 1, 2, 3, 4], "fps": 9},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 9},
            ],
        },
        {
            "id": "attack",
            "label": "Attack (Hammer)",
            "row": 6,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "defaultFps": 12,
            "loop": "once",
            "note": "Full 8-frame overhead windup and hammer swing; snappy 6-frame [0,1,3,4,6,7] hits faster.",
            "presets": [
                {"id": "all", "label": "Full 8-Frame Swing", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 12},
                {"id": "snappy", "label": "Snappy 6-Frame", "frames": [0, 1, 3, 4, 6, 7], "fps": 12},
            ],
        },
        {
            "id": "hurt",
            "label": "Hurt / Stagger",
            "row": 7,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 7],
            "defaultFps": 10,
            "loop": "once",
            "note": "Recoil and recovery; trimming f5-f6 avoids redundant recovery bounce.",
            "presets": [
                {"id": "recommended", "label": "Suggested Trim", "frames": [0, 1, 2, 3, 4, 7], "fps": 10},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 10},
            ],
        },
        {
            "id": "death",
            "label": "Death / Downed",
            "row": 8,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 6, 7],
            "defaultFps": 8,
            "loop": "once",
            "note": "Collapse sequence; dropping near-duplicate floor frame f5 tightens fall pacing.",
            "presets": [
                {"id": "recommended", "label": "Suggested Trim (No f5)", "frames": [0, 1, 2, 3, 4, 6, 7], "fps": 8},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 8},
            ],
        },
        {
            "id": "flask",
            "label": "Flask (Alchemist)",
            "row": 5,
            "allFrames": [0, 1],
            "recommendedFrames": [0, 1],
            "defaultFps": 6,
            "loop": "once",
            "note": "Row 5 cols [0,1]: Alchemist potion flask prep & toss.",
            "presets": [
                {"id": "all", "label": "2-Frame Special", "frames": [0, 1], "fps": 6},
            ],
        },
        {
            "id": "turret",
            "label": "Turret (Artillerist)",
            "row": 5,
            "allFrames": [2, 3],
            "recommendedFrames": [2, 3],
            "defaultFps": 5,
            "loop": "once",
            "note": "Row 5 cols [2,3]: Kneel and deploy eldritch cannon turret.",
            "presets": [
                {"id": "all", "label": "2-Frame Special", "frames": [2, 3], "fps": 5},
            ],
        },
        {
            "id": "punch",
            "label": "Punch (Armorer)",
            "row": 5,
            "allFrames": [4, 5],
            "recommendedFrames": [4, 5],
            "defaultFps": 8,
            "loop": "once",
            "note": "Row 5 cols [4,5]: Armorer Thunder Gauntlet windup & punch.",
            "presets": [
                {"id": "all", "label": "2-Frame Special", "frames": [4, 5], "fps": 8},
            ],
        },
        {
            "id": "wrench",
            "label": "Wrench (Battle Smith)",
            "row": 5,
            "allFrames": [6, 7],
            "recommendedFrames": [6, 7],
            "defaultFps": 6,
            "loop": "once",
            "note": "Row 5 cols [6,7]: Wrench tinker & Steel Defender point command.",
            "presets": [
                {"id": "all", "label": "2-Frame Special", "frames": [6, 7], "fps": 6},
            ],
        },
        {
            "id": "row5_all",
            "label": "Row 5 All",
            "row": 5,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "defaultFps": 4,
            "loop": "loop",
            "note": "All 8 frames of Row 5 (4 distinct 2-frame Artificer subclass specials).",
            "presets": [
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 4},
            ],
        },
    ]


def build_crossbow_clips() -> list[dict]:
    return [
        {
            "id": "idle",
            "label": "Idle",
            "row": 0,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 5, 6, 7],
            "defaultFps": 6,
            "loop": "loop",
            "note": "f4 dips 8-9px shorter than neighbors; dropping f4 stabilizes the idle stance.",
            "presets": [
                {"id": "recommended", "label": "Suggested Trim (No f4)", "frames": [0, 1, 2, 3, 5, 6, 7], "fps": 6},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 6},
                {"id": "subtle", "label": "Subtle 4-Frame", "frames": [0, 1, 5, 6], "fps": 5},
            ],
        },
        {
            "id": "walk",
            "label": "Walk",
            "row": 1,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 4, 5, 6],
            "defaultFps": 9,
            "loop": "loop",
            "note": "Generated unarmed (without crossbow); f3~f7 nearly duplicate and f5 dips to 175px. Try 6-frame [0,1,2,4,5,6] or crisp 4-frame [0,2,4,7].",
            "presets": [
                {"id": "recommended_6", "label": "Suggested 6-Frame", "frames": [0, 1, 2, 4, 5, 6], "fps": 9},
                {"id": "crisp_4", "label": "Crisp 4-Frame", "frames": [0, 2, 4, 7], "fps": 8},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 10},
            ],
        },
        {
            "id": "climb",
            "label": "Climb",
            "row": 2,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 5],
            "defaultFps": 8,
            "loop": "loop",
            "note": "Back-view climb with slung crossbow; f6-f7 repeat earlier grip. Trimming to [0..5] tightens the loop.",
            "presets": [
                {"id": "recommended", "label": "Suggested Trim (0..5)", "frames": [0, 1, 2, 3, 4, 5], "fps": 8},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 8},
            ],
        },
        {
            "id": "jump",
            "label": "Jump",
            "row": 3,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "defaultFps": 10,
            "loop": "once",
            "note": "Full 8-frame jump arc holding crossbow with airborne elevation preserved.",
            "presets": [
                {"id": "all", "label": "Full 8-Frame Arc", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 10},
                {"id": "snappy", "label": "Snappy 6-Frame", "frames": [0, 2, 3, 4, 6, 7], "fps": 10},
            ],
        },
        {
            "id": "cast",
            "label": "Cast / Command",
            "row": 4,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "defaultFps": 9,
            "loop": "once",
            "note": "Holds crossbow consistently across all 8 cast/command frames.",
            "presets": [
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 9},
                {"id": "compact", "label": "Compact 5-Frame", "frames": [0, 1, 3, 4, 7], "fps": 9},
            ],
        },
        {
            "id": "attack",
            "label": "Attack (Crossbow)",
            "row": 6,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 2, 3, 4, 5, 7],
            "defaultFps": 11,
            "loop": "once",
            "note": "Aim, bolt loose & reload; f0 and f1 are near-identical aim frames so dropping f1/f6 makes the shot snappier.",
            "presets": [
                {"id": "recommended", "label": "Suggested Shot (No f1/f6)", "frames": [0, 2, 3, 4, 5, 7], "fps": 11},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 11},
            ],
        },
        {
            "id": "hurt",
            "label": "Hurt / Stagger",
            "row": 7,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 7],
            "defaultFps": 10,
            "loop": "once",
            "note": "Hit stagger and recovery; trimming f5-f6 avoids redundant recovery bounce.",
            "presets": [
                {"id": "recommended", "label": "Suggested Trim", "frames": [0, 1, 2, 3, 4, 7], "fps": 10},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 10},
            ],
        },
        {
            "id": "death",
            "label": "Death / Downed",
            "row": 8,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 6, 7],
            "defaultFps": 8,
            "loop": "once",
            "note": "Collapse sequence; dropping near-duplicate floor frame f5 tightens fall pacing.",
            "presets": [
                {"id": "recommended", "label": "Suggested Trim (No f5)", "frames": [0, 1, 2, 3, 4, 6, 7], "fps": 8},
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 8},
            ],
        },
        {
            "id": "flask",
            "label": "Flask (Alchemist)",
            "row": 5,
            "allFrames": [0, 1],
            "recommendedFrames": [0, 1],
            "defaultFps": 6,
            "loop": "once",
            "note": "Row 5 cols [0,1]: Alchemist potion flask prep & toss.",
            "presets": [
                {"id": "all", "label": "2-Frame Special", "frames": [0, 1], "fps": 6},
            ],
        },
        {
            "id": "turret",
            "label": "Turret (Artillerist)",
            "row": 5,
            "allFrames": [2, 3],
            "recommendedFrames": [2, 3],
            "defaultFps": 5,
            "loop": "once",
            "note": "Row 5 cols [2,3]: Kneel and deploy eldritch cannon turret.",
            "presets": [
                {"id": "all", "label": "2-Frame Special", "frames": [2, 3], "fps": 5},
            ],
        },
        {
            "id": "punch",
            "label": "Punch (Armorer)",
            "row": 5,
            "allFrames": [4, 5],
            "recommendedFrames": [4, 5],
            "defaultFps": 8,
            "loop": "once",
            "note": "Row 5 cols [4,5]: Armorer Thunder Gauntlet windup & punch.",
            "presets": [
                {"id": "all", "label": "2-Frame Special", "frames": [4, 5], "fps": 8},
            ],
        },
        {
            "id": "wrench",
            "label": "Wrench (Battle Smith)",
            "row": 5,
            "allFrames": [6, 7],
            "recommendedFrames": [6, 7],
            "defaultFps": 6,
            "loop": "once",
            "note": "Row 5 cols [6,7]: Wrench tinker & Steel Defender point command.",
            "presets": [
                {"id": "all", "label": "2-Frame Special", "frames": [6, 7], "fps": 6},
            ],
        },
        {
            "id": "row5_all",
            "label": "Row 5 All",
            "row": 5,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "defaultFps": 4,
            "loop": "loop",
            "note": "All 8 frames of Row 5 (4 distinct 2-frame Artificer subclass specials).",
            "presets": [
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 4},
            ],
        },
    ]


def detect_rows_and_cols(img: Image.Image) -> list[list[tuple[int, int, int, int]]]:
    w, h = img.size
    alpha = img.getchannel("A")
    px = alpha.load()

    row_has = [any(px[x, y] > 20 for x in range(w)) for y in range(h)]
    rows: list[tuple[int, int]] = []
    in_r = False
    start = 0
    for y, has in enumerate(row_has):
        if has and not in_r:
            start = y
            in_r = True
        elif not has and in_r:
            if (y - 1) - start + 1 > 20:
                rows.append((start, y - 1))
            in_r = False
    if in_r and (h - 1) - start + 1 > 20:
        rows.append((start, h - 1))

    assert len(rows) == ROWS, f"Expected {ROWS} rows, detected {len(rows)}: {rows}"

    grid_boxes: list[list[tuple[int, int, int, int]]] = []
    for ri, (y0, y1) in enumerate(rows):
        col_has = [any(px[x, y] > 20 for y in range(y0, y1 + 1)) for x in range(w)]
        cols: list[tuple[int, int]] = []
        in_c = False
        c_start = 0
        for x, has in enumerate(col_has):
            if has and not in_c:
                c_start = x
                in_c = True
            elif not has and in_c:
                if (x - 1) - c_start + 1 > 15:
                    cols.append((c_start, x - 1))
                in_c = False
        if in_c and (w - 1) - c_start + 1 > 15:
            cols.append((c_start, w - 1))

        assert len(cols) == COLS, f"Row {ri}: expected {COLS} cols, detected {len(cols)}: {cols}"

        row_boxes: list[tuple[int, int, int, int]] = []
        for ci, (x0, x1) in enumerate(cols):
            sub_a = alpha.crop((x0, y0, x1 + 1, y1 + 1))
            mask = sub_a.point(lambda v: 255 if v > 20 else 0)
            bb = mask.getbbox()
            assert bb is not None, f"Empty cell at row {ri}, col {ci}"
            fx0 = x0 + bb[0]
            fy0 = y0 + bb[1]
            fx1 = x0 + bb[2]
            fy1 = y0 + bb[3]
            row_boxes.append((fx0, fy0, fx1, fy1))
        grid_boxes.append(row_boxes)

    return grid_boxes


def clean_crop(img: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    crop = img.crop(box).copy()
    cpx = crop.load()
    cw, ch = crop.size
    for yy in range(ch):
        for xx in range(cw):
            r, g, b, a = cpx[xx, yy]
            if a <= 10:
                cpx[xx, yy] = (0, 0, 0, 0)
    return crop


def measure_feet_span(crop: Image.Image) -> tuple[float, int]:
    cw, ch = crop.size
    cpx = crop.load()
    y_start = max(0, int(ch * 0.88))
    fxs = [
        xx
        for yy in range(y_start, ch)
        for xx in range(cw)
        if cpx[xx, yy][3] > 128
    ]
    if not fxs:
        return cw / 2.0, 0
    return (min(fxs) + max(fxs)) / 2.0, max(fxs) - min(fxs)


def slice_sheet(spec: dict) -> dict:
    src_path = ROOT / spec["source"]
    img = Image.open(src_path).convert("RGBA")
    grid_boxes = detect_rows_and_cols(img)

    # Fit uniform column anchor grid from Row 0 feet midpoints
    feet0: list[float] = []
    for ci in range(COLS):
        crop0 = clean_crop(img, grid_boxes[0][ci])
        mid_x, _ = measure_feet_span(crop0)
        feet0.append(grid_boxes[0][ci][0] + mid_x)

    step = (feet0[COLS - 1] - feet0[0]) / float(COLS - 1)
    base = sum(feet0[i] - i * step for i in range(COLS)) / float(COLS)

    atlas = Image.new("RGBA", (CELL_W * COLS, CELL_H * ROWS), (0, 0, 0, 0))
    frame_metrics: list[list[dict]] = []

    for ri in range(ROWS):
        bottoms = sorted(b[3] for b in grid_boxes[ri])
        if ri in GROUNDED_ROWS:
            row_ground_y = None
        elif ri == 3:
            row_ground_y = max(bottoms)
        else:
            row_ground_y = bottoms[len(bottoms) // 2]

        row_metrics: list[dict] = []
        for ci in range(COLS):
            fx0, fy0, fx1, fy1 = grid_boxes[ri][ci]
            crop = clean_crop(img, (fx0, fy0, fx1, fy1))
            crop_w, crop_h = crop.size
            _, feet_span = measure_feet_span(crop)

            anchor_x = base + ci * step
            local_dx = round(ANCHOR_X - (anchor_x - fx0))
            dest_x = ci * CELL_W + local_dx

            if ri in GROUNDED_ROWS:
                local_dy = ANCHOR_Y - crop_h
            else:
                assert row_ground_y is not None
                local_dy = round(ANCHOR_Y - (row_ground_y - fy0))
            dest_y = ri * CELL_H + local_dy

            cell_x0 = ci * CELL_W
            cell_x1 = (ci + 1) * CELL_W
            cell_y0 = ri * CELL_H
            cell_y1 = (ri + 1) * CELL_H

            assert cell_x0 <= dest_x and dest_x + crop_w <= cell_x1, (
                f"{spec['id']} r{ri} c{ci}: X overflow [{dest_x}..{dest_x + crop_w}] vs [{cell_x0}..{cell_x1}]"
            )
            assert cell_y0 <= dest_y and dest_y + crop_h <= cell_y1, (
                f"{spec['id']} r{ri} c{ci}: Y overflow [{dest_y}..{dest_y + crop_h}] vs [{cell_y0}..{cell_y1}]"
            )

            atlas.paste(crop, (dest_x, dest_y), crop)
            row_metrics.append({
                "width": crop_w,
                "height": crop_h,
                "feetSpan": feet_span,
            })
        frame_metrics.append(row_metrics)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    atlas_out = OUT_DIR / spec["atlasFilename"]
    atlas.save(atlas_out, format="PNG", optimize=True)

    # Export 128x128 portrait from Row 0 col 0 cell upper 58% centered on ANCHOR_X
    cell0 = atlas.crop((0, 0, CELL_W, CELL_H))
    bb0 = cell0.getbbox()
    assert bb0 is not None
    head_top = max(0, bb0[1] - 4)
    char_h = bb0[3] - bb0[1]
    crop_h = max(96, int(round(char_h * 0.58)))
    crop_w = crop_h
    px0 = max(0, min(CELL_W - crop_w, ANCHOR_X - crop_w // 2))
    py0 = max(0, min(CELL_H - crop_h, head_top))
    portrait = cell0.crop((px0, py0, px0 + crop_w, py0 + crop_h)).resize(
        (128, 128), Image.Resampling.LANCZOS
    )
    portrait_out = OUT_DIR / spec["portraitFilename"]
    portrait.save(portrait_out, format="PNG", optimize=True)

    print(
        f"Sliced {spec['id']}: {atlas_out.name} ({atlas.size[0]}x{atlas.size[1]}), "
        f"portrait {portrait_out.name} (128x128), base={base:.1f}, step={step:.2f}"
    )

    return {
        "id": spec["id"],
        "label": spec["label"],
        "sourceFile": spec["source"],
        "imageUrl": f"./assets/sprites/artificer/{spec['atlasFilename']}",
        "portraitUrl": f"./assets/sprites/artificer/{spec['portraitFilename']}",
        "referenceHeight": frame_metrics[0][0]["height"],
        "displayScale": spec["displayScale"],
        "clips": spec["clips"],
        "frameMetrics": frame_metrics,
    }


def main() -> None:
    specs = [
        {
            "id": "artificer_hammer",
            "label": "Artificer (Hammer & Shield)",
            "source": "Gemini_Generated_Image_hv2gqzhv2gqzhv2g.png",
            "atlasFilename": "artificer_hammer.png",
            "portraitFilename": "artificer_hammer_portrait.png",
            "displayScale": 1.0,
            "clips": build_hammer_clips(),
        },
        {
            "id": "artificer_crossbow",
            "label": "Artificer (Crossbow)",
            "source": "Gemini_Generated_Image_hv2gqzhv2gqzhv2g (1).png",
            "atlasFilename": "artificer_crossbow.png",
            "portraitFilename": "artificer_crossbow_portrait.png",
            "displayScale": 1.07,
            "clips": build_crossbow_clips(),
        },
    ]

    sheets = [slice_sheet(s) for s in specs]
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

    manifest_path = OUT_DIR / "artificer_sheets.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote manifest: {manifest_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
