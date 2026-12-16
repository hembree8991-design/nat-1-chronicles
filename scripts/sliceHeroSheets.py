#!/usr/bin/env python3
"""Slice uploaded D&D hero sprite sheets into anchor-normalized 352x256 atlases.

Reads the raw 2048x2048 RGBA sprite sheets and outputs into
public/assets/sprites/heroes/:
  - <sheet_id>.webp (2816x2304, 8x9 grid of 352x256 cells, anchor at 176, 240)
  - <sheet_id>_portrait.png (128x128 head-and-shoulders crop)
  - hero_sheets.json (unified manifest v2 across all classes & weapon variants)

Pure Python 3 + Pillow (no numpy dependency).
"""

from __future__ import annotations

from collections import deque
import colorsys
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "sprites" / "heroes"


def resolve_raw_path(rel: str | Path) -> Path:
    p = ROOT / rel
    return p if p.exists() else ROOT / "raw_archive" / rel

CELL_W = 352
CELL_H = 256
COLS = 8
ROWS = 9
ANCHOR_X = 176
ANCHOR_Y = 240
GROUNDED_ROWS = {0, 1, 4, 5, 6, 7}
REF_STANDING_HEIGHT = 198.0


def build_artificer_hammer_clips() -> list[dict]:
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
            "label": "Attack (Hammer & Shield)",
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
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [0, 1], "fps": 6}],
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
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [2, 3], "fps": 5}],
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
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [4, 5], "fps": 8}],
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
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [6, 7], "fps": 6}],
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
            "presets": [{"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 4}],
        },
    ]


def build_artificer_crossbow_clips() -> list[dict]:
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
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [0, 1], "fps": 6}],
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
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [2, 3], "fps": 5}],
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
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [4, 5], "fps": 8}],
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
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [6, 7], "fps": 6}],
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
            "presets": [{"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 4}],
        },
    ]


def build_standard_clips(
    variant: str,
    variant_label: str,
    idle_heights: list[int],
    med_idle_h: int,
    death_col_count: int,
) -> list[dict]:
    trimmed_idle = [i for i, h in enumerate(idle_heights) if h >= med_idle_h - 6]
    if len(trimmed_idle) < 4:
        trimmed_idle = [0, 1, 2, 3, 4, 5, 6, 7]
    idle_dipped = [i for i, h in enumerate(idle_heights) if h < med_idle_h - 6]

    idle_presets = []
    if trimmed_idle != [0, 1, 2, 3, 4, 5, 6, 7]:
        idle_presets.append({"id": "recommended", "label": "Suggested Trim", "frames": trimmed_idle, "fps": 6})
    idle_presets.append({"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 6})
    idle_presets.append({"id": "subtle", "label": "Subtle 4-Frame", "frames": [0, 1, 5, 6], "fps": 5})

    atk_fps = 12 if variant == "melee" else 11
    if death_col_count == 7:
        death_all = [0, 1, 2, 3, 4, 5, 6]
        death_rec = [0, 1, 2, 3, 4, 5, 6]
        death_presets = [{"id": "all", "label": "All 7 Frames", "frames": death_all, "fps": 8}]
        death_note = "7-frame collapse sequence (col 7 mirrors final prone pose)."
    else:
        death_all = [0, 1, 2, 3, 4, 5, 6, 7]
        death_rec = [0, 1, 2, 3, 4, 6, 7]
        death_presets = [
            {"id": "recommended", "label": "Suggested Trim (No f5)", "frames": death_rec, "fps": 8},
            {"id": "all", "label": "All 8 Raw", "frames": death_all, "fps": 8},
        ]
        death_note = "Collapse sequence; dropping near-duplicate floor frame f5 tightens fall pacing."

    idle_note = (
        f"Auto-trimmed dipped frame(s) {idle_dipped} (>=7px shorter than median {med_idle_h}px)."
        if idle_dipped
        else f"Steady breathing cycle (median height {med_idle_h}px)."
    )

    return [
        {
            "id": "idle",
            "label": "Idle",
            "row": 0,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": trimmed_idle,
            "defaultFps": 6,
            "loop": "loop",
            "note": idle_note,
            "presets": idle_presets,
        },
        {
            "id": "walk",
            "label": "Walk",
            "row": 1,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 4, 5, 7],
            "defaultFps": 9,
            "loop": "loop",
            "note": "6-frame stride [0,1,2,4,5,7] or crisp 4-frame [0,2,5,7] removes near-duplicate steps.",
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
            "note": "Back-view climb cycle trimmed to [0..5] for even pacing.",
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
            "note": "Full 8-frame jump arc preserving airborne elevation.",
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
            "note": "Spellcasting & tactical command gesture sequence.",
            "presets": [
                {"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 9},
                {"id": "compact", "label": "Compact 5-Frame", "frames": [0, 1, 3, 4, 7], "fps": 9},
            ],
        },
        {
            "id": "attack",
            "label": f"Attack ({variant_label})",
            "row": 6,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "defaultFps": atk_fps,
            "loop": "once",
            "note": f"Full 8-frame {variant_label} attack sequence; snappy 6-frame [0,1,3,4,6,7] speeds release.",
            "presets": [
                {"id": "all", "label": "Full 8-Frame", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": atk_fps},
                {"id": "snappy", "label": "Snappy 6-Frame", "frames": [0, 1, 3, 4, 6, 7], "fps": atk_fps},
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
            "allFrames": death_all,
            "recommendedFrames": death_rec,
            "defaultFps": 8,
            "loop": "once",
            "note": death_note,
            "presets": death_presets,
        },
        {
            "id": "special_1",
            "label": "Special 1 (R5 0-1)",
            "row": 5,
            "allFrames": [0, 1],
            "recommendedFrames": [0, 1],
            "defaultFps": 6,
            "loop": "once",
            "note": "Row 5 cols [0,1]: Class special pose 1.",
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [0, 1], "fps": 6}],
        },
        {
            "id": "special_2",
            "label": "Special 2 (R5 2-3)",
            "row": 5,
            "allFrames": [2, 3],
            "recommendedFrames": [2, 3],
            "defaultFps": 6,
            "loop": "once",
            "note": "Row 5 cols [2,3]: Class special pose 2.",
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [2, 3], "fps": 6}],
        },
        {
            "id": "special_3",
            "label": "Special 3 (R5 4-5)",
            "row": 5,
            "allFrames": [4, 5],
            "recommendedFrames": [4, 5],
            "defaultFps": 6,
            "loop": "once",
            "note": "Row 5 cols [4,5]: Class special pose 3.",
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [4, 5], "fps": 6}],
        },
        {
            "id": "special_4",
            "label": "Special 4 (R5 6-7)",
            "row": 5,
            "allFrames": [6, 7],
            "recommendedFrames": [6, 7],
            "defaultFps": 6,
            "loop": "once",
            "note": "Row 5 cols [6,7]: Class special pose 4.",
            "presets": [{"id": "all", "label": "2-Frame Special", "frames": [6, 7], "fps": 6}],
        },
        {
            "id": "row5_all",
            "label": "Row 5 All",
            "row": 5,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "defaultFps": 4,
            "loop": "loop",
            "note": "All 8 frames of Row 5 class specials.",
            "presets": [{"id": "all", "label": "All 8 Raw", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 4}],
        },
    ]


def clear_corners(img: Image.Image) -> None:
    w, h = img.size
    px = img.load()
    for cy in list(range(0, 16)) + list(range(h - 16, h)):
        for cx in list(range(0, 16)) + list(range(w - 16, w)):
            if px[cx, cy][3] > 0:
                px[cx, cy] = (0, 0, 0, 0)


def row_alpha_counts(alpha_img: Image.Image) -> list[int]:
    w, h = alpha_img.size
    data = alpha_img.tobytes()
    cnts = [0] * h
    for y in range(h):
        row = data[y * w : (y + 1) * w]
        cnts[y] = sum(1 for v in row if v > 20)
    return cnts


def col_alpha_counts(alpha_crop: Image.Image) -> list[int]:
    w, h = alpha_crop.size
    data = alpha_crop.tobytes()
    cnts = [0] * w
    for y in range(h):
        row = data[y * w : (y + 1) * w]
        for x, v in enumerate(row):
            if v > 20:
                cnts[x] += 1
    return cnts


def split_bands(counts: list[int], min_len: int, max_single: int) -> list[tuple[int, int]]:
    bands: list[tuple[int, int]] = []
    in_b = False
    start = 0
    for i, c in enumerate(counts):
        if c > 0 and not in_b:
            start = i
            in_b = True
        elif c == 0 and in_b:
            if i - start >= min_len:
                bands.append((start, i - 1))
            in_b = False
    if in_b and len(counts) - start >= min_len:
        bands.append((start, len(counts) - 1))

    out: list[tuple[int, int]] = []
    queue = list(bands)
    while queue:
        a, b = queue.pop(0)
        if b - a + 1 > max_single:
            lo = a + int((b - a) * 0.30)
            hi = a + int((b - a) * 0.70)
            if lo <= hi:
                cut = min(range(lo, hi + 1), key=lambda k: counts[k])
                if cut - a >= min_len and b - cut >= min_len:
                    queue.insert(0, (cut + 1, b))
                    queue.insert(0, (a, cut - 1))
                    continue
        out.append((a, b))
    return out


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


def detect_grid_and_anchors(img: Image.Image, sid: str) -> tuple[list[list[tuple[int, int, int, int]]], float, float]:
    w, h = img.size
    alpha = img.getchannel("A")

    rows = split_bands(row_alpha_counts(alpha), min_len=20, max_single=320)
    assert len(rows) == ROWS, f"{sid}: expected {ROWS} rows, detected {len(rows)}: {rows}"

    # Row 0 columns determine uniform step & base X anchor
    y0, y1 = rows[0]
    c0_spans = split_bands(col_alpha_counts(alpha.crop((0, y0, w, y1 + 1))), min_len=15, max_single=320)
    assert len(c0_spans) == COLS, f"{sid} row 0: expected {COLS} cols, detected {len(c0_spans)}"

    feet0: list[float] = []
    for x0, x1 in c0_spans:
        sub_a = alpha.crop((x0, y0, x1 + 1, y1 + 1))
        bb = sub_a.point(lambda v: 255 if v > 20 else 0).getbbox()
        assert bb is not None
        fx0 = x0 + bb[0]
        fy0 = y0 + bb[1]
        fx1 = x0 + bb[2]
        fy1 = y0 + bb[3]
        crop0 = img.crop((fx0, fy0, fx1, fy1))
        mid_x, _ = measure_feet_span(crop0)
        feet0.append(fx0 + mid_x)

    step = (feet0[COLS - 1] - feet0[0]) / float(COLS - 1)
    base = sum(feet0[i] - i * step for i in range(COLS)) / float(COLS)

    max_col_w = max(260, int(step * 1.45))
    grid_boxes: list[list[tuple[int, int, int, int]]] = []
    for ri, (ry0, ry1) in enumerate(rows):
        col_spans = split_bands(col_alpha_counts(alpha.crop((0, ry0, w, ry1 + 1))), min_len=15, max_single=max_col_w)
        if ri == 8 and len(col_spans) == 7:
            pass  # Handled gracefully (e.g. barbarian_ranged Row 8)
        else:
            assert len(col_spans) == COLS, f"{sid} row {ri}: expected {COLS} cols, detected {len(col_spans)}: {col_spans}"

        row_boxes: list[tuple[int, int, int, int]] = []
        for ci, (x0, x1) in enumerate(col_spans):
            sub_a = alpha.crop((x0, ry0, x1 + 1, ry1 + 1))
            bb = sub_a.point(lambda v: 255 if v > 20 else 0).getbbox()
            assert bb is not None, f"{sid}: empty cell at row {ri}, col {ci}"
            row_boxes.append((x0 + bb[0], ry0 + bb[1], x0 + bb[2], ry0 + bb[3]))
        grid_boxes.append(row_boxes)

    return grid_boxes, base, step


def punch_black_pockets(crop: Image.Image) -> int:
    """Remove trapped interior pure-black background pockets (e.g. inside drawn bows) while keeping 1px outlines."""
    cw, ch = crop.size
    if cw < 7 or ch < 7:
        return 0
    px = crop.load()

    dark = bytearray(cw * ch)
    for y in range(ch):
        ro = y * cw
        for x in range(cw):
            r, g, b, a = px[x, y]
            if a > 200 and r <= 6 and g <= 6 and b <= 6:
                dark[ro + x] = 1

    # Erode by radius 2 (5x5 all dark) so 1-3px outlines are never seeds
    eroded = bytearray(cw * ch)
    for y in range(2, ch - 2):
        for x in range(2, cw - 2):
            if not dark[y * cw + x]:
                continue
            ok = True
            for dy in (-2, -1, 0, 1, 2):
                ro = (y + dy) * cw
                if not (
                    dark[ro + x - 2]
                    and dark[ro + x - 1]
                    and dark[ro + x]
                    and dark[ro + x + 1]
                    and dark[ro + x + 2]
                ):
                    ok = False
                    break
            if ok:
                eroded[y * cw + x] = 1

    # 4-connected components of eroded seeds >= 60px
    seed_vis = bytearray(cw * ch)
    seeds: list[tuple[int, int]] = []
    for y in range(2, ch - 2):
        for x in range(2, cw - 2):
            idx = y * cw + x
            if not eroded[idx] or seed_vis[idx]:
                continue
            q = deque([(x, y)])
            seed_vis[idx] = 1
            comp: list[tuple[int, int]] = []
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    nidx = ny * cw + nx
                    if eroded[nidx] and not seed_vis[nidx]:
                        seed_vis[nidx] = 1
                        q.append((nx, ny))
            if len(comp) >= 60:
                seeds.extend(comp)

    if not seeds:
        return 0

    # Flood-fill outward within dark fringe, preserving 1px outlines adjacent to original colored or transparent pixels
    orig = crop.copy()
    opx = orig.load()
    clear_vis = bytearray(cw * ch)
    fq = deque()
    for sx, sy in seeds:
        sidx = sy * cw + sx
        if not clear_vis[sidx]:
            clear_vis[sidx] = 1
            fq.append((sx, sy))

    cleared = 0
    while fq:
        cx, cy = fq.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        cleared += 1
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 1 <= nx < cw - 1 and 1 <= ny < ch - 1:
                nidx = ny * cw + nx
                if not clear_vis[nidx]:
                    nr, ng, nb, na = opx[nx, ny]
                    if na > 80 and nr <= 26 and ng <= 26 and nb <= 26:
                        touches_boundary = False
                        for ox, oy in ((nx - 1, ny), (nx + 1, ny), (nx, ny - 1), (nx, ny + 1)):
                            rr, gg, bb, aa = opx[ox, oy]
                            if aa <= 10 or (aa > 128 and (rr > 38 or gg > 38 or bb > 38)):
                                touches_boundary = True
                                break
                        if not touches_boundary:
                            clear_vis[nidx] = 1
                            fq.append((nx, ny))

    return cleared


def clean_crop(img: Image.Image, box: tuple[int, int, int, int]) -> tuple[Image.Image, int, int, int]:
    crop = img.crop(box).copy()
    cpx = crop.load()
    cw, ch = crop.size
    for yy in range(ch):
        for xx in range(cw):
            if cpx[xx, yy][3] <= 10:
                cpx[xx, yy] = (0, 0, 0, 0)
    pockets_cleared = punch_black_pockets(crop)
    bb = crop.getbbox()
    if bb is not None and bb != (0, 0, cw, ch):
        return crop.crop(bb), pockets_cleared, bb[0], bb[1]
    return crop, pockets_cleared, 0, 0


def recolor_teal_cloth(im: Image.Image, mode: str) -> Image.Image:
    """Recolor teal/cyan cloth/tabard/scarf pixels to red, blue, or white while preserving armor, gold trim, skin, and outlines."""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 16:
                continue
            hh, s, v = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
            hdeg = hh * 360.0
            if 128.0 <= hdeg <= 238.0 and s >= 0.13 and v >= 0.10:
                hw = 1.0
                if hdeg < 158.0:
                    hw = (hdeg - 128.0) / 30.0
                elif hdeg > 222.0:
                    hw = (238.0 - hdeg) / 16.0
                sw = min(1.0, (s - 0.13) / 0.12)
                wgt = max(0.0, min(1.0, hw * sw))
                if wgt <= 0.0:
                    continue
                if mode == "red":
                    th = 3.0 / 360.0
                    ts = min(0.86, s * 1.18 + 0.08)
                    tv = min(1.0, v * 1.06)
                elif mode == "blue":
                    th = 220.0 / 360.0
                    ts = min(0.90, s * 1.22 + 0.10)
                    tv = min(1.0, v * 1.04)
                elif mode == "white":
                    th = 42.0 / 360.0
                    ts = s * 0.10
                    tv = min(0.97, 0.28 + v * 0.92)
                else:
                    continue
                nr, ng, nb = colorsys.hsv_to_rgb(th, ts, tv)
                rr = int(round((1.0 - wgt) * r + wgt * (nr * 255.0)))
                gg = int(round((1.0 - wgt) * g + wgt * (ng * 255.0)))
                bb = int(round((1.0 - wgt) * b + wgt * (nb * 255.0)))
                px[x, y] = (rr, gg, bb, a)
    return rgba


def slice_sheet(spec: dict) -> dict:
    src_path = resolve_raw_path(spec["source"])
    assert src_path.exists(), f"Missing source file: {src_path}"
    img = Image.open(src_path).convert("RGBA")
    clear_corners(img)

    grid_boxes, base, step = detect_grid_and_anchors(img, spec["id"])

    atlas = Image.new("RGBA", (CELL_W * COLS, CELL_H * ROWS), (0, 0, 0, 0))
    frame_metrics: list[list[dict]] = []
    total_pockets_cleared = 0

    for ri in range(ROWS):
        row_boxes = grid_boxes[ri]
        bottoms = sorted(b[3] for b in row_boxes)
        if ri in GROUNDED_ROWS:
            row_ground_y = None
        elif ri == 3:
            row_ground_y = max(bottoms)
        else:
            row_ground_y = bottoms[len(bottoms) // 2]

        row_metrics: list[dict] = []
        last_placed: tuple[Image.Image, int, int, dict] | None = None

        for ci in range(COLS):
            if ci < len(row_boxes):
                fx0, fy0, fx1, fy1 = row_boxes[ci]
                crop, cleared, dx_trim, dy_trim = clean_crop(img, (fx0, fy0, fx1, fy1))
                if spec.get("clothColor"):
                    crop = recolor_teal_cloth(crop, spec["clothColor"])
                total_pockets_cleared += cleared
                crop_w, crop_h = crop.size
                _, feet_span = measure_feet_span(crop)

                anchor_x = base + ci * step
                fx0_eff = fx0 + dx_trim
                fy0_eff = fy0 + dy_trim

                local_dx = round(ANCHOR_X - (anchor_x - fx0_eff))
                dest_x = ci * CELL_W + local_dx

                if ri in GROUNDED_ROWS:
                    local_dy = ANCHOR_Y - crop_h
                else:
                    assert row_ground_y is not None
                    local_dy = round(ANCHOR_Y - (row_ground_y - fy0_eff))
                dest_y = ri * CELL_H + local_dy

                metric = {"width": crop_w, "height": crop_h, "feetSpan": feet_span}
                last_placed = (crop, local_dx, local_dy, metric)
            else:
                # Duplicate col 6's final prone pose into col 7 for 7-col death row
                assert last_placed is not None
                crop, local_dx, local_dy, metric = last_placed
                crop_w, crop_h = crop.size
                dest_x = ci * CELL_W + local_dx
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
            row_metrics.append(dict(metric))
        frame_metrics.append(row_metrics)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    atlas_filename = f"{spec['id']}.webp"
    portrait_filename = f"{spec['id']}_portrait.png"
    atlas_out = OUT_DIR / atlas_filename
    atlas.save(atlas_out, format="WEBP", quality=94, method=4)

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
    portrait_out = OUT_DIR / portrait_filename
    portrait.save(portrait_out, format="PNG", optimize=True)

    idle_heights = [m["height"] for m in frame_metrics[0]]
    med_idle_h = sorted(idle_heights)[len(idle_heights) // 2]
    display_scale = round(REF_STANDING_HEIGHT / float(med_idle_h), 3)

    if spec["id"] == "artificer_hammer":
        clips = build_artificer_hammer_clips()
    elif spec["id"] == "artificer_crossbow":
        clips = build_artificer_crossbow_clips()
    else:
        clips = build_standard_clips(
            variant=spec["variant"],
            variant_label=spec["variantLabel"],
            idle_heights=idle_heights,
            med_idle_h=med_idle_h,
            death_col_count=len(grid_boxes[8]),
        )

    size_kb = atlas_out.stat().st_size / 1024.0
    print(
        f"Sliced {spec['id']:19s} -> {atlas_filename:24s} ({size_kb:6.1f} KB) | "
        f"medH={med_idle_h} scale={display_scale:.3f} pockets={total_pockets_cleared:5d} "
        f"r8_cols={len(grid_boxes[8])}"
    )

    return {
        "id": spec["id"],
        "classId": spec["classId"],
        "variant": spec["variant"],
        "variantLabel": spec["variantLabel"],
        "label": spec["label"],
        "sourceFile": spec["source"],
        "imageUrl": f"./assets/sprites/heroes/{atlas_filename}",
        "portraitUrl": f"./assets/sprites/heroes/{portrait_filename}",
        "referenceHeight": med_idle_h,
        "displayScale": display_scale,
        "clips": clips,
        "frameMetrics": frame_metrics,
    }


def build_wizard_clips(variant_label: str, is_crossbow: bool) -> list[dict]:
    atk_label = "Crossbow" if is_crossbow else "Staff Swing"
    atk_presets = (
        [
            {"id": "recommended", "label": "Aim & Shoot (0..3)", "frames": [0, 1, 2, 3], "fps": 9},
            {"id": "reload", "label": "Fire & Reset (4..7)", "frames": [4, 5, 6, 7], "fps": 9},
            {"id": "all", "label": "Full 8-Frame Volley", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 9},
        ]
        if is_crossbow
        else [
            {"id": "recommended", "label": "High Swing (0..3)", "frames": [0, 1, 2, 3], "fps": 9},
            {"id": "sweep", "label": "Low Sweep (4..7)", "frames": [4, 5, 6, 7], "fps": 9},
            {"id": "all", "label": "Full 8-Frame Combo", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 9},
        ]
    )
    return [
        {
            "id": "idle",
            "label": "Idle",
            "row": 0,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 5,
            "loop": "loop",
            "note": f"4-frame {variant_label} ready stance.",
            "presets": [{"id": "all", "label": "4-Frame Idle", "frames": [0, 1, 2, 3], "fps": 5}],
        },
        {
            "id": "walk",
            "label": "Walk",
            "row": 1,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 8,
            "loop": "loop",
            "note": f"4-frame {variant_label} stride cycle.",
            "presets": [{"id": "all", "label": "4-Frame Stride", "frames": [0, 1, 2, 3], "fps": 8}],
        },
        {
            "id": "cast",
            "label": "Cast / Evocation",
            "row": 4,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 8,
            "loop": "once",
            "note": "Row 4 combines Evocation Blast (0..3) and Arcane Wave Push (4..7).",
            "presets": [
                {"id": "recommended", "label": "Evocation Blast (0..3)", "frames": [0, 1, 2, 3], "fps": 8},
                {"id": "wave", "label": "Arcane Wave (4..7)", "frames": [4, 5, 6, 7], "fps": 8},
                {"id": "all", "label": "Full Combo (0..7)", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 8},
            ],
        },
        {
            "id": "attack",
            "label": f"Attack ({atk_label})",
            "row": 6,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 9,
            "loop": "once",
            "note": f"8-frame {atk_label} attack variants assembled from Wizard rows 2 and 3.",
            "presets": atk_presets,
        },
        {
            "id": "hurt",
            "label": "Hurt / Stagger",
            "row": 7,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 9,
            "loop": "once",
            "note": "4-frame hit stagger and recovery.",
            "presets": [{"id": "all", "label": "4-Frame Hurt", "frames": [0, 1, 2, 3], "fps": 9}],
        },
        {
            "id": "death",
            "label": "Death / Downed",
            "row": 8,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 6,
            "loop": "once",
            "note": "4-frame collapse onto the battlefield.",
            "presets": [{"id": "all", "label": "4-Frame Collapse", "frames": [0, 1, 2, 3], "fps": 6}],
        },
        {
            "id": "jump",
            "label": "Arcane Shield (Jump)",
            "row": 3,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 7,
            "loop": "once",
            "note": "Arcane hex barrier cast protecting the wizard.",
            "presets": [{"id": "all", "label": "Arcane Shield (0..3)", "frames": [0, 1, 2, 3], "fps": 7}],
        },
        {
            "id": "spellbook",
            "label": "Spellbook Cast",
            "row": 5,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 7,
            "loop": "once",
            "note": "Row 5 cols [0..3]: Opens arcane grimoire to channel spells.",
            "presets": [{"id": "all", "label": "Spellbook (0..3)", "frames": [0, 1, 2, 3], "fps": 7}],
        },
        {
            "id": "divination",
            "label": "Divination Eye",
            "row": 5,
            "allFrames": [4, 5, 6, 7],
            "recommendedFrames": [4, 5, 6, 7],
            "defaultFps": 7,
            "loop": "once",
            "note": "Row 5 cols [4..7]: Summons third-eye divination sigil.",
            "presets": [{"id": "all", "label": "Divination (4..7)", "frames": [4, 5, 6, 7], "fps": 7}],
        },
        {
            "id": "arcane_idle",
            "label": "Arcane Idle",
            "row": 2,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 5,
            "loop": "loop",
            "note": "Row 2 holds unarmed Arcane Ready (0..3) and Arcane Gesture (4..7).",
            "presets": [
                {"id": "recommended", "label": "Arcane Ready (0..3)", "frames": [0, 1, 2, 3], "fps": 5},
                {"id": "all", "label": "All 8 Poses", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 5},
            ],
        },
    ]


def build_warlock_clips(variant_label: str, is_crossbow: bool) -> list[dict]:
    atk_label = "Crossbow" if is_crossbow else "Pact Blade"
    atk_presets = (
        [
            {"id": "recommended", "label": "Aim & Shoot (0..3)", "frames": [0, 1, 2, 3], "fps": 9},
            {"id": "reload", "label": "Quick Shot (4..7)", "frames": [4, 5, 6, 7], "fps": 9},
            {"id": "all", "label": "Full 8-Frame Volley", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 9},
        ]
        if is_crossbow
        else [
            {"id": "recommended", "label": "Thrust Lunge (0..3)", "frames": [0, 1, 2, 3], "fps": 9},
            {"id": "slash", "label": "Overhead Slash (4..7)", "frames": [4, 5, 6, 7], "fps": 9},
            {"id": "all", "label": "Full 8-Frame Combo", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 9},
        ]
    )
    return [
        {
            "id": "idle",
            "label": "Idle",
            "row": 0,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 5,
            "loop": "loop",
            "note": f"4-frame {variant_label} ready stance.",
            "presets": [{"id": "all", "label": "4-Frame Idle", "frames": [0, 1, 2, 3], "fps": 5}],
        },
        {
            "id": "walk",
            "label": "Walk",
            "row": 1,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 8,
            "loop": "loop",
            "note": f"4-frame {variant_label} stride cycle.",
            "presets": [{"id": "all", "label": "4-Frame Stride", "frames": [0, 1, 2, 3], "fps": 8}],
        },
        {
            "id": "cast",
            "label": "Cast / Eldritch Blast",
            "row": 4,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 8,
            "loop": "once",
            "note": "Row 4 combines Eldritch Blast (0..3) and Hex Wave (4..7).",
            "presets": [
                {"id": "recommended", "label": "Eldritch Blast (0..3)", "frames": [0, 1, 2, 3], "fps": 8},
                {"id": "wave", "label": "Hex Wave (4..7)", "frames": [4, 5, 6, 7], "fps": 8},
                {"id": "all", "label": "Full Combo (0..7)", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 8},
            ],
        },
        {
            "id": "attack",
            "label": f"Attack ({atk_label})",
            "row": 6,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 9,
            "loop": "once",
            "note": f"8-frame {atk_label} attack variants assembled from Warlock rows 2 and 3.",
            "presets": atk_presets,
        },
        {
            "id": "hurt",
            "label": "Hurt / Stagger",
            "row": 7,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 9,
            "loop": "once",
            "note": "4-frame hit stagger and recovery.",
            "presets": [{"id": "all", "label": "4-Frame Hurt", "frames": [0, 1, 2, 3], "fps": 9}],
        },
        {
            "id": "death",
            "label": "Death / Downed",
            "row": 8,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 6,
            "loop": "once",
            "note": "4-frame collapse onto the battlefield.",
            "presets": [{"id": "all", "label": "4-Frame Collapse", "frames": [0, 1, 2, 3], "fps": 6}],
        },
        {
            "id": "jump",
            "label": "Armor of Agathys",
            "row": 3,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 7,
            "loop": "once",
            "note": "Eldritch ward barrier cast protecting the warlock.",
            "presets": [{"id": "all", "label": "Eldritch Ward (0..3)", "frames": [0, 1, 2, 3], "fps": 7}],
        },
        {
            "id": "summon_imp",
            "label": "Pact Familiar",
            "row": 5,
            "allFrames": [0, 1, 2, 3],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 7,
            "loop": "once",
            "note": "Row 5 cols [0..3]: Kneels and summons a winged pact imp familiar.",
            "presets": [{"id": "all", "label": "Summon Imp (0..3)", "frames": [0, 1, 2, 3], "fps": 7}],
        },
        {
            "id": "dark_aura",
            "label": "Shadow Curse Aura",
            "row": 5,
            "allFrames": [4, 5, 6, 7],
            "recommendedFrames": [4, 5, 6, 7],
            "defaultFps": 7,
            "loop": "once",
            "note": "Row 5 cols [4..7]: Channels dark eldritch shadow aura.",
            "presets": [{"id": "all", "label": "Dark Aura (4..7)", "frames": [4, 5, 6, 7], "fps": 7}],
        },
        {
            "id": "eldritch_idle",
            "label": "Eldritch Ready",
            "row": 2,
            "allFrames": [0, 1, 2, 3, 4, 5, 6, 7],
            "recommendedFrames": [0, 1, 2, 3],
            "defaultFps": 5,
            "loop": "loop",
            "note": "Row 2 holds unarmed Eldritch Ready (0..3) and Hex Gesture (4..7).",
            "presets": [
                {"id": "recommended", "label": "Eldritch Ready (0..3)", "frames": [0, 1, 2, 3], "fps": 5},
                {"id": "all", "label": "All 8 Poses", "frames": [0, 1, 2, 3, 4, 5, 6, 7], "fps": 5},
            ],
        },
    ]


def is_bg_white(r: int, g: int, b: int) -> bool:
    mn = min(r, g, b)
    mx = max(r, g, b)
    return mn >= 232 and (mx - mn) <= 18


def remove_white_background(crop_rgb: Image.Image, punch_interior: bool = True) -> Image.Image:
    cw, ch = crop_rgb.size
    pw, ph = cw + 8, ch + 8
    padded = Image.new("RGB", (pw, ph), (255, 255, 255))
    padded.paste(crop_rgb, (4, 4))
    px = padded.load()

    bg = bytearray(pw * ph)
    q: deque[tuple[int, int]] = deque()
    for x in range(pw):
        for y in (0, ph - 1):
            idx = y * pw + x
            if not bg[idx] and is_bg_white(*px[x, y]):
                bg[idx] = 1
                q.append((x, y))
    for y in range(ph):
        for x in (0, pw - 1):
            idx = y * pw + x
            if not bg[idx] and is_bg_white(*px[x, y]):
                bg[idx] = 1
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < pw and 0 <= ny < ph:
                nidx = ny * pw + nx
                if not bg[nidx] and is_bg_white(*px[nx, ny]):
                    bg[nidx] = 1
                    q.append((nx, ny))

    if punch_interior:
        vis = bytearray(pw * ph)
        for y in range(ph):
            for x in range(pw):
                idx = y * pw + x
                if bg[idx] or vis[idx]:
                    continue
                r, g, b = px[x, y]
                if min(r, g, b) >= 242 and (max(r, g, b) - min(r, g, b)) <= 10:
                    cq: deque[tuple[int, int]] = deque([(x, y)])
                    vis[idx] = 1
                    comp: list[int] = []
                    while cq:
                        cx, cy = cq.popleft()
                        comp.append(cy * pw + cx)
                        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                            if 0 <= nx < pw and 0 <= ny < ph:
                                nidx = ny * pw + nx
                                if not bg[nidx] and not vis[nidx]:
                                    nr, ng, nb = px[nx, ny]
                                    if min(nr, ng, nb) >= 242 and (max(nr, ng, nb) - min(nr, ng, nb)) <= 10:
                                        vis[nidx] = 1
                                        cq.append((nx, ny))
                    if len(comp) >= 12:
                        for cidx in comp:
                            bg[cidx] = 1

    out = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    opx = out.load()
    for y in range(ph):
        ro = y * pw
        for x in range(pw):
            if not bg[ro + x]:
                r, g, b = px[x, y]
                opx[x, y] = (r, g, b, 255)

    # 1-pass white-fringe cleanup on opaque pixels adjacent to transparent background
    for y in range(1, ph - 1):
        ro = y * pw
        for x in range(1, pw - 1):
            if bg[ro + x]:
                continue
            adj_bg = (
                bg[ro + x - 1]
                or bg[ro + x + 1]
                or bg[(y - 1) * pw + x]
                or bg[(y + 1) * pw + x]
            )
            if not adj_bg:
                continue
            r, g, b = px[x, y]
            if min(r, g, b) >= 205 and (max(r, g, b) - min(r, g, b)) <= 20:
                lum = (r + g + b) / 3.0
                alpha_f = max(0.0, min(1.0, (242.0 - lum) / 40.0))
                if alpha_f <= 0.08:
                    opx[x, y] = (0, 0, 0, 0)
                else:
                    nr = max(0, min(255, round((r - 255.0 * (1.0 - alpha_f)) / alpha_f)))
                    ng = max(0, min(255, round((g - 255.0 * (1.0 - alpha_f)) / alpha_f)))
                    nb = max(0, min(255, round((b - 255.0 * (1.0 - alpha_f)) / alpha_f)))
                    opx[x, y] = (nr, ng, nb, round(alpha_f * 255))

    unpadded = out.crop((4, 4, pw - 4, ph - 4))
    bb = unpadded.getbbox()
    return unpadded.crop(bb) if bb else unpadded


def extract_4x6_cells(
    src_path: Path,
    skip_interior_cells: set[tuple[int, int]] | None = None,
) -> tuple[list[list[Image.Image]], int]:
    skip_set = skip_interior_cells or set()
    img = Image.open(src_path).convert("RGB")
    w, h = img.size
    px = img.load()

    row_cnt = [0] * h
    for y in range(h):
        c = 0
        for x in range(0, w, 2):
            r, g, b = px[x, y]
            if min(r, g, b) < 235 or (max(r, g, b) - min(r, g, b)) > 16:
                c += 1
        row_cnt[y] = c
    rows = split_bands(row_cnt, min_len=30, max_single=420)
    assert len(rows) == 6, f"{src_path.name}: expected 6 rows, detected {len(rows)}: {rows}"

    raw_grid: list[list[Image.Image]] = []
    for ri, (ry0, ry1) in enumerate(rows):
        col_cnt = [0] * w
        for x in range(w):
            c = 0
            for y in range(ry0, ry1 + 1, 2):
                r, g, b = px[x, y]
                if min(r, g, b) < 235 or (max(r, g, b) - min(r, g, b)) > 16:
                    c += 1
            col_cnt[x] = c
        cols = split_bands(col_cnt, min_len=25, max_single=540)
        assert len(cols) == 4, f"{src_path.name} row {ri}: expected 4 cols, detected {len(cols)}: {cols}"

        row_cells: list[Image.Image] = []
        for ci, (x0, x1) in enumerate(cols):
            crop = img.crop((max(0, x0 - 4), max(0, ry0 - 4), min(w, x1 + 5), min(h, ry1 + 5)))
            cleaned = remove_white_background(crop, punch_interior=((ri, ci) not in skip_set))
            row_cells.append(cleaned)
        raw_grid.append(row_cells)

    raw_idle_heights = sorted(c.size[1] for c in raw_grid[0])
    raw_idle_h = raw_idle_heights[len(raw_idle_heights) // 2]
    scale = REF_STANDING_HEIGHT / float(raw_idle_h)

    scaled_grid: list[list[Image.Image]] = []
    for row_cells in raw_grid:
        s_row: list[Image.Image] = []
        for cell in row_cells:
            sw = max(1, round(cell.size[0] * scale))
            sh = max(1, round(cell.size[1] * scale))
            s_row.append(cell.resize((sw, sh), Image.Resampling.LANCZOS))
        scaled_grid.append(s_row)

    return scaled_grid, raw_idle_h


def slice_4x6_whitebg_variant(
    spec: dict,
    cast_grid: list[list[Image.Image]],
    clips: list[dict],
) -> dict:
    src_path = resolve_raw_path(spec["source"])
    assert src_path.exists(), f"Missing {spec['classId']} source file: {src_path}"
    wep_grid, raw_idle_h = extract_4x6_cells(src_path)

    row_sources: list[list[Image.Image | None]] = [
        [*wep_grid[0], None, None, None, None],               # Row 0: Idle (4f)
        [*wep_grid[1], None, None, None, None],               # Row 1: Walk (4f)
        [*cast_grid[0], *cast_grid[2]],                       # Row 2: Class Magic Ready / Gesture (8f)
        [*cast_grid[5], None, None, None, None],              # Row 3: Arcane Shield / Jump (4f)
        [*cast_grid[1], *cast_grid[2]],                       # Row 4: Evocation Cast / Push (8f)
        [*cast_grid[3], *cast_grid[4]],                       # Row 5: Specials (8f)
        [*wep_grid[2], *wep_grid[3]],                         # Row 6: Weapon Attack Variants (8f)
        [*wep_grid[4], None, None, None, None],               # Row 7: Hurt (4f)
        [*wep_grid[5], None, None, None, None],               # Row 8: Death (4f)
    ]

    atlas = Image.new("RGBA", (CELL_W * COLS, CELL_H * ROWS), (0, 0, 0, 0))
    frame_metrics: list[list[dict]] = []

    for ri in range(ROWS):
        row_metrics: list[dict] = []
        for ci in range(COLS):
            crop = row_sources[ri][ci]
            if crop is None:
                row_metrics.append({"width": 0, "height": 0, "feetSpan": 0})
                continue

            cw, ch = crop.size
            assert cw <= CELL_W, f"{spec['id']} r{ri} c{ci}: width {cw} > {CELL_W}"
            assert ch <= CELL_H, f"{spec['id']} r{ri} c{ci}: height {ch} > {CELL_H}"

            feet_x, feet_span = measure_feet_span(crop)
            local_dx = max(0, min(CELL_W - cw, round(ANCHOR_X - feet_x)))
            y_bot = min(CELL_H - 2, ANCHOR_Y + 12) if (ri == 3 and ci == 2) else ANCHOR_Y
            local_dy = max(0, min(CELL_H - ch, y_bot - ch))

            dest_x = ci * CELL_W + local_dx
            dest_y = ri * CELL_H + local_dy
            atlas.paste(crop, (dest_x, dest_y), crop)
            row_metrics.append({"width": cw, "height": ch, "feetSpan": feet_span})
        frame_metrics.append(row_metrics)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    atlas_filename = f"{spec['id']}.webp"
    portrait_filename = f"{spec['id']}_portrait.png"
    atlas_out = OUT_DIR / atlas_filename
    atlas.save(atlas_out, format="WEBP", quality=94, method=4)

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
    portrait_out = OUT_DIR / portrait_filename
    portrait.save(portrait_out, format="PNG", optimize=True)

    idle_heights = [m["height"] for m in frame_metrics[0] if m["height"] > 0]
    med_idle_h = sorted(idle_heights)[len(idle_heights) // 2]
    display_scale = round(REF_STANDING_HEIGHT / float(med_idle_h), 3)

    size_kb = atlas_out.stat().st_size / 1024.0
    print(
        f"Sliced {spec['id']:19s} -> {atlas_filename:24s} ({size_kb:6.1f} KB) | "
        f"medH={med_idle_h} (raw={raw_idle_h}) scale={display_scale:.3f} white-bg-removed"
    )

    return {
        "id": spec["id"],
        "classId": spec["classId"],
        "variant": spec["variant"],
        "variantLabel": spec["variantLabel"],
        "label": spec["label"],
        "sourceFile": spec["source"],
        "imageUrl": f"./assets/sprites/heroes/{atlas_filename}",
        "portraitUrl": f"./assets/sprites/heroes/{portrait_filename}",
        "referenceHeight": med_idle_h,
        "displayScale": display_scale,
        "clips": clips,
        "frameMetrics": frame_metrics,
    }


def main() -> None:
    specs = [
        # Artificer
        {
            "id": "artificer_hammer",
            "classId": "artificer",
            "variant": "melee",
            "variantLabel": "Hammer & Shield",
            "label": "Artificer (Hammer & Shield)",
            "source": "Gemini_Generated_Image_hv2gqzhv2gqzhv2g.png",
        },
        {
            "id": "artificer_crossbow",
            "classId": "artificer",
            "variant": "ranged",
            "variantLabel": "Crossbow",
            "label": "Artificer (Crossbow)",
            "source": "Gemini_Generated_Image_hv2gqzhv2gqzhv2g (1).png",
        },
        # Barbarian
        {
            "id": "barbarian_melee",
            "classId": "barbarian",
            "variant": "melee",
            "variantLabel": "Greataxe",
            "label": "Barbarian (Greataxe)",
            "source": "Gemini_Generated_Image_6tx3kl6tx3kl6tx3.png",
        },
        {
            "id": "barbarian_ranged",
            "classId": "barbarian",
            "variant": "ranged",
            "variantLabel": "Spear & Shield",
            "label": "Barbarian (Spear & Shield)",
            "source": "Gemini_Generated_Image_6tx3kl6tx3kl6tx3 (1).png",
        },
        # Bard
        {
            "id": "bard_melee",
            "classId": "bard",
            "variant": "melee",
            "variantLabel": "Rapier",
            "label": "Bard (Rapier)",
            "source": "bard/Gemini_Generated_Image_5plhev5plhev5plh.png",
        },
        {
            "id": "bard_ranged",
            "classId": "bard",
            "variant": "ranged",
            "variantLabel": "Bow",
            "label": "Bard (Bow)",
            "source": "bard/Gemini_Generated_Image_5plhev5plhev5plh (1).png",
        },
        # Cleric
        {
            "id": "cleric_melee",
            "classId": "cleric",
            "variant": "melee",
            "variantLabel": "Mace & Shield",
            "label": "Cleric (Mace & Shield)",
            "source": "cleric/Gemini_Generated_Image_gc7b2wgc7b2wgc7b (2).png",
            "clothColor": "white",
        },
        {
            "id": "cleric_ranged",
            "classId": "cleric",
            "variant": "ranged",
            "variantLabel": "Crossbow",
            "label": "Cleric (Crossbow)",
            "source": "cleric/Gemini_Generated_Image_gc7b2wgc7b2wgc7b (3).png",
            "clothColor": "white",
        },
        # Druid
        {
            "id": "druid_melee",
            "classId": "druid",
            "variant": "melee",
            "variantLabel": "Staff & Shield",
            "label": "Druid (Staff & Shield)",
            "source": "Druid/Gemini_Generated_Image_7mfqaa7mfqaa7mfq.png",
        },
        {
            "id": "druid_ranged",
            "classId": "druid",
            "variant": "ranged",
            "variantLabel": "Bow",
            "label": "Druid (Bow)",
            "source": "Druid/Gemini_Generated_Image_7mfqaa7mfqaa7mfq (1).png",
        },
        # Fighter
        {
            "id": "fighter_melee",
            "classId": "fighter",
            "variant": "melee",
            "variantLabel": "Sword & Shield",
            "label": "Fighter (Sword & Shield)",
            "source": "fighter/Gemini_Generated_Image_6dgjhg6dgjhg6dgj.png",
            "clothColor": "red",
        },
        {
            "id": "fighter_ranged",
            "classId": "fighter",
            "variant": "ranged",
            "variantLabel": "Bow",
            "label": "Fighter (Bow)",
            "source": "fighter/Gemini_Generated_Image_6dgjhg6dgjhg6dgj (1).png",
            "clothColor": "red",
        },
        # Monk (NOTE: (1).png is Quarterstaff melee; .png is Bow ranged!)
        {
            "id": "monk_melee",
            "classId": "monk",
            "variant": "melee",
            "variantLabel": "Quarterstaff",
            "label": "Monk (Quarterstaff)",
            "source": "monk/Gemini_Generated_Image_xtgf05xtgf05xtgf (1).png",
        },
        {
            "id": "monk_ranged",
            "classId": "monk",
            "variant": "ranged",
            "variantLabel": "Bow",
            "label": "Monk (Bow)",
            "source": "monk/Gemini_Generated_Image_xtgf05xtgf05xtgf.png",
        },
        # Paladin
        {
            "id": "paladin_melee",
            "classId": "paladin",
            "variant": "melee",
            "variantLabel": "Sword & Shield",
            "label": "Paladin (Sword & Shield)",
            "source": "paladin/Gemini_Generated_Image_x20yxx20yxx20yxx.png",
            "clothColor": "blue",
        },
        {
            "id": "paladin_ranged",
            "classId": "paladin",
            "variant": "ranged",
            "variantLabel": "Bow",
            "label": "Paladin (Bow)",
            "source": "paladin/Gemini_Generated_Image_x20yxx20yxx20yxx (1).png",
            "clothColor": "blue",
        },
        # Ranger
        {
            "id": "ranger_melee",
            "classId": "ranger",
            "variant": "melee",
            "variantLabel": "Dual Swords",
            "label": "Ranger (Dual Swords)",
            "source": "Ranger/Gemini_Generated_Image_gw2y36gw2y36gw2y.png",
        },
        {
            "id": "ranger_ranged",
            "classId": "ranger",
            "variant": "ranged",
            "variantLabel": "Bow",
            "label": "Ranger (Bow)",
            "source": "Ranger/Gemini_Generated_Image_gw2y36gw2y36gw2y (1).png",
        },
        # Rogue
        {
            "id": "rogue_melee",
            "classId": "rogue",
            "variant": "melee",
            "variantLabel": "Dual Daggers",
            "label": "Rogue (Dual Daggers)",
            "source": "rogue/Gemini_Generated_Image_armjiuarmjiuarmj.png",
        },
        {
            "id": "rogue_ranged",
            "classId": "rogue",
            "variant": "ranged",
            "variantLabel": "Bow",
            "label": "Rogue (Bow)",
            "source": "rogue/Gemini_Generated_Image_armjiuarmjiuarmj (1).png",
        },
        # Sorcerer
        {
            "id": "sorcerer_staff",
            "classId": "sorcerer",
            "variant": "ranged",
            "variantLabel": "Arcane Staff",
            "label": "Sorcerer (Arcane Staff)",
            "source": "sorcerer/Gemini_Generated_Image_26kdhg26kdhg26kd (2).png",
        },
        {
            "id": "sorcerer_sword",
            "classId": "sorcerer",
            "variant": "melee",
            "variantLabel": "Spellblade",
            "label": "Sorcerer (Spellblade)",
            "source": "sorcerer/Gemini_Generated_Image_26kdhg26kdhg26kd (3).png",
        },
    ]

    wizard_specs = [
        {
            "id": "wizard_staff",
            "classId": "wizard",
            "variant": "melee",
            "variantLabel": "Staff & Grimoire",
            "label": "Wizard (Staff & Grimoire)",
            "source": "wizard/Gemini_Generated_Image (9).jpeg",
        },
        {
            "id": "wizard_crossbow",
            "classId": "wizard",
            "variant": "ranged",
            "variantLabel": "Crossbow & Grimoire",
            "label": "Wizard (Crossbow & Grimoire)",
            "source": "wizard/Gemini_Generated_Image (10).jpeg",
        },
    ]

    warlock_specs = [
        {
            "id": "warlock_blade",
            "classId": "warlock",
            "variant": "melee",
            "variantLabel": "Pact Blade",
            "label": "Warlock (Pact Blade)",
            "source": "warlock/Gemini_Generated_Image (14).jpeg",
        },
        {
            "id": "warlock_crossbow",
            "classId": "warlock",
            "variant": "ranged",
            "variantLabel": "Crossbow",
            "label": "Warlock (Crossbow)",
            "source": "warlock/Gemini_Generated_Image (13).jpeg",
        },
    ]

    class_defaults = {
        "artificer": {"default": "artificer_hammer", "melee": "artificer_hammer", "ranged": "artificer_crossbow"},
        "barbarian": {"default": "barbarian_melee", "melee": "barbarian_melee", "ranged": "barbarian_ranged"},
        "bard": {"default": "bard_melee", "melee": "bard_melee", "ranged": "bard_ranged"},
        "cleric": {"default": "cleric_melee", "melee": "cleric_melee", "ranged": "cleric_ranged"},
        "druid": {"default": "druid_melee", "melee": "druid_melee", "ranged": "druid_ranged"},
        "fighter": {"default": "fighter_melee", "melee": "fighter_melee", "ranged": "fighter_ranged"},
        "monk": {"default": "monk_melee", "melee": "monk_melee", "ranged": "monk_ranged"},
        "paladin": {"default": "paladin_melee", "melee": "paladin_melee", "ranged": "paladin_ranged"},
        "ranger": {"default": "ranger_ranged", "melee": "ranger_melee", "ranged": "ranger_ranged"},
        "rogue": {"default": "rogue_melee", "melee": "rogue_melee", "ranged": "rogue_ranged"},
        "sorcerer": {"default": "sorcerer_staff", "melee": "sorcerer_sword", "ranged": "sorcerer_staff"},
        "warlock": {"default": "warlock_blade", "melee": "warlock_blade", "ranged": "warlock_crossbow"},
        "wizard": {"default": "wizard_staff", "melee": "wizard_staff", "ranged": "wizard_crossbow"},
    }

    sheets = [slice_sheet(s) for s in specs]

    # Wizard 4x6 white-background sheets assembled with spellcasting sheet (11)
    wizard_cast_path = resolve_raw_path(Path("wizard") / "Gemini_Generated_Image (11).jpeg")
    wiz_cast_grid, _ = extract_4x6_cells(wizard_cast_path, skip_interior_cells={(5, 2)})
    for ws in wizard_specs:
        wiz_clips = build_wizard_clips(ws["variantLabel"], ws["variant"] == "ranged")
        sheets.append(slice_4x6_whitebg_variant(ws, wiz_cast_grid, wiz_clips))

    # Warlock 4x6 white-background sheets assembled with spellcasting sheet (12)
    warlock_cast_path = resolve_raw_path(Path("warlock") / "Gemini_Generated_Image (12).jpeg")
    war_cast_grid, _ = extract_4x6_cells(warlock_cast_path, skip_interior_cells={(5, 1), (5, 2)})
    for wls in warlock_specs:
        war_clips = build_warlock_clips(wls["variantLabel"], wls["variant"] == "ranged")
        sheets.append(slice_4x6_whitebg_variant(wls, war_cast_grid, war_clips))

    manifest = {
        "version": 2,
        "cellWidth": CELL_W,
        "cellHeight": CELL_H,
        "cols": COLS,
        "rows": ROWS,
        "anchorX": ANCHOR_X,
        "anchorY": ANCHOR_Y,
        "classDefaults": class_defaults,
        "sheets": sheets,
    }

    manifest_path = OUT_DIR / "hero_sheets.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    total_mb = sum(p.stat().st_size for p in OUT_DIR.iterdir() if p.is_file()) / (1024.0 * 1024.0)
    print(f"Wrote manifest: {manifest_path.relative_to(ROOT)} ({len(sheets)} sheets, {total_mb:.2f} MB total)")


if __name__ == "__main__":
    main()
