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

from collections import deque
import json
from pathlib import Path
from statistics import median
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
    # === 5 NEW ACT 1 BOSS & MINION SHEETS (Neutral-Gray 2048x2048 Grids) ===
    {
        "id": "boss_mummy_lord",
        "visualKind": "boss_mummy_lord",
        "name": "Khem-Ra, Cursed Pharaoh",
        "sourceImage": "mummy/Gemini_Generated_Image_88378e09ddc956da.jpeg",
        "gridRows": 6,
        "gridCols": 6,
        "flipRows": [],
        "punchInterior": True,
        "anchorYRows": [240, 240, 240, 240, 240, 240],
        "targetWorldH": 14.8,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 10, "loop": "loop"},
            {"id": "attack", "label": "Attack", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 5, "cols": [0, 1, 2], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 5, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
        ],
    },
    {
        "id": "mummy_guard",
        "visualKind": "mummy_guard",
        "name": "Canopic Spear-Guard",
        "sourceImage": "mummy/Gemini_Generated_Image_bf8b7fb42fb80bf3.jpeg",
        "gridRows": 6,
        "gridCols": 6,
        "flipRows": [],
        "punchInterior": True,
        "anchorYRows": [240, 240, 240, 240, 240, 240],
        "targetWorldH": 9.4,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 10, "loop": "loop"},
            {"id": "attack", "label": "Attack", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 5, "cols": [0, 1, 2], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 5, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
        ],
    },
    {
        "id": "boss_rat_king",
        "visualKind": "boss_rat_king",
        "name": "Skritch, The Sewer Rat-King",
        "sourceImage": "rat/Gemini_Generated_Image_fb899f6f236043ae.jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "flipRows": [0],
        "punchInterior": False,
        "anchorYRows": [240, 240, 240, 240, 240, 240],
        "targetWorldH": 13.8,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 2, "cols": [0, 1, 4, 5], "fps": 10, "loop": "loop"},
            {"id": "attack", "label": "Attack", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 3, "cols": [0, 1, 2, 3], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
        ],
    },
    {
        "id": "sewer_rat",
        "visualKind": "sewer_rat",
        "name": "Plague Sewer Rat",
        "sourceImage": "rat/Gemini_Generated_Image_fb899f6f236043ae (1).jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "flipRows": [0],
        "punchInterior": False,
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 5.6,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "loop"},
            {"id": "attack", "label": "Attack", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 13, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 3, "cols": [0, 1, 2], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 13, "loop": "once", "shareRow": 2},
        ],
    },
    {
        "id": "boss_stone_dragon",
        "visualKind": "boss_stone_dragon",
        "name": "Gorgoroth, Quarry Stone Dragon",
        "sourceImage": "stonedragon/Gemini_Generated_Image_b9db7709eca7261e.jpeg",
        "gridRows": 6,
        "gridCols": 6,
        "flipRows": [0, 1, 2, 3, 4, 5],
        "punchInterior": False,
        "stripGroundShadow": True,
        "anchorYRows": [240, 240, 240, 240, 240, 240],
        "targetWorldH": 14.2,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 10, "loop": "loop"},
            {"id": "attack", "label": "Attack", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 4, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 5, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
        ],
    },
    # === 10 NEW CREATURE, SUMMON & BOSS SHEETS (Neutral-Gray 2048x2048 Grids) ===
    {
        "id": "plague_mosquito",
        "visualKind": "plague_mosquito",
        "name": "Blight Giant Mosquito",
        "sourceImage": "mosquito/Gemini_Generated_Image_d324f0df41d05525.jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "flipRows": [],
        "punchInterior": True,
        "anchorYRows": [226, 226, 226, 240, 240],
        "targetWorldH": 7.8,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 10, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "loop", "shareRow": 0},
            {"id": "attack", "label": "Attack", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 3, "cols": [0, 1], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
        ],
    },
    {
        "id": "sand_scorpion",
        "visualKind": "sand_scorpion",
        "name": "Dune Blade-Scorpion",
        "sourceImage": "scorpion/Gemini_Generated_Image_3239753dc42bdd64.jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "flipRows": [0, 1, 2, 3],
        "punchInterior": True,
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 7.2,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "loop", "shareRow": 0},
            {"id": "attack", "label": "Attack", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 3, "cols": [0, 1, 2], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
        ],
    },
    {
        "id": "reef_crab",
        "visualKind": "reef_crab",
        "name": "Barnacle Reef-Brute",
        "sourceImage": "crab/Gemini_Generated_Image (15).jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "flipRows": [],
        "punchInterior": False,
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 10.8,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 10, "loop": "loop", "shareRow": 0},
            {"id": "attack", "label": "Attack", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 3, "cols": [0, 1, 2], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
        ],
    },
    {
        "id": "anubis_guardian",
        "visualKind": "anubis_guardian",
        "name": "Anubis Tomb-Sentinel",
        "sourceImage": "dogmummy/Gemini_Generated_Image_3239753dc42bdd64.jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "flipRows": [],
        "punchInterior": True,
        "anchorYRows": [240, 240, 240, 240, 240, 240],
        "targetWorldH": 10.8,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 2, "cols": [0, 3, 4, 5], "fps": 10, "loop": "loop"},
            {"id": "attack", "label": "Attack", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 3, "cols": [0, 1], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
        ],
    },
    {
        "id": "shade_claw",
        "visualKind": "shade_claw",
        "name": "Umbral Shade-Claw",
        "sourceImage": "shade claw/Gemini_Generated_Image_0031f55c681479da.jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "flipRows": [],
        "punchInterior": False,
        "anchorYRows": [226, 226, 226, 240, 240],
        "targetWorldH": 10.0,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 10, "loop": "loop", "shareRow": 0},
            {"id": "attack", "label": "Attack", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 3, "cols": [0, 1], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
        ],
    },
    {
        "id": "boss_necromancer",
        "visualKind": "boss_necromancer",
        "name": "Vaelgor, Bone-Reaper",
        "sourceImage": "necromancer/Gemini_Generated_Image_272a25875f1d04ba.jpeg",
        "gridRows": 6,
        "gridCols": 6,
        "flipRows": [],
        "punchInterior": True,
        "anchorYRows": [240, 240, 240, 240, 240, 240],
        "targetWorldH": 14.6,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 10, "loop": "loop"},
            {"id": "attack", "label": "Attack", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 5, "cols": [0, 1, 2], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 5, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
        ],
    },
    {
        "id": "risen_skeleton",
        "visualKind": "risen_skeleton",
        "name": "Risen Ossuary Skeleton",
        "sourceImage": "necromancer/Gemini_Generated_Image_30e9519e73af1caa.jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "flipRows": [],
        "punchInterior": True,
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 8.6,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 10, "loop": "loop"},
            {"id": "attack", "label": "Attack", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 3, "cols": [0, 1], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once", "shareRow": 2},
        ],
    },
    {
        "id": "boss_forge_giant",
        "visualKind": "boss_forge_giant",
        "name": "Vulcanox, Molten Forge-Giant",
        "sourceImage": "forge giant/Gemini_Generated_Image_d74caba503a47706.jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "flipRows": [],
        "punchInterior": True,
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 15.4,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "loop", "shareRow": 0},
            {"id": "attack", "label": "Attack", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 3, "cols": [0, 1], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
        ],
    },
    {
        "id": "gatling_construct",
        "visualKind": "gatling_construct",
        "name": "Clockwork Gatling-Automaton",
        "sourceImage": "construct machinegun/Gemini_Generated_Image_91c4fab51b1bea43.jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "flipRows": [],
        "punchInterior": True,
        "anchorYRows": [240, 240, 240, 240, 240],
        "targetWorldH": 11.6,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 10, "loop": "loop", "shareRow": 0},
            {"id": "attack", "label": "Attack", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 3, "cols": [0, 1], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
        ],
    },
    {
        "id": "boss_chronophage",
        "visualKind": "boss_chronophage",
        "name": "Aeon-Maw, Chronophage Warden",
        "sourceImage": "chronophage/Gemini_Generated_Image_dde6b4eb39fb560d.jpeg",
        "gridRows": 5,
        "gridCols": 6,
        "flipRows": [],
        "punchInterior": False,
        "anchorYRows": [224, 224, 224, 224, 240, 240],
        "targetWorldH": 14.8,
        "clipMapping": [
            {"id": "idle", "label": "Idle", "srcRow": 0, "cols": [0, 1, 2, 3, 4, 5], "fps": 8, "loop": "loop"},
            {"id": "walk", "label": "Walk", "srcRow": 2, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "loop"},
            {"id": "attack", "label": "Attack", "srcRow": 3, "cols": [0, 1, 2, 3, 4, 5], "fps": 12, "loop": "once"},
            {"id": "cast", "label": "Cast", "srcRow": 1, "cols": [0, 1, 2, 3, 4, 5], "fps": 11, "loop": "once"},
            {"id": "hurt", "label": "Hurt", "srcRow": 4, "cols": [0, 1], "fps": 10, "loop": "once"},
            {"id": "death", "label": "Death", "srcRow": 4, "cols": [0, 1, 2, 3, 4, 5], "fps": 9, "loop": "once"},
        ],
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
    # Focus square on upper-center 78% for tall upright foes, or head (right side) for wide beasts
    if cw > ch * 1.2:
        side = min(cw, ch)
        x0 = max(0, cw - side)
    else:
        side = max(1, min(cw, int(round(ch * 0.78))))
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


def is_bg_gray(r: int, g: int, b: int, bg: tuple[int, int, int], strip_shadow: bool = False) -> bool:
    chroma = max(r, g, b) - min(r, g, b)
    if max(abs(r - bg[0]), abs(g - bg[1]), abs(b - bg[2])) <= 22 and chroma <= 14:
        return True
    if strip_shadow and 80 <= min(r, g, b) and max(r, g, b) <= bg[0] + 14 and chroma <= 8:
        return True
    return False


def remove_gray_background(
    crop_rgb: Image.Image,
    bg: tuple[int, int, int],
    punch_interior: bool = False,
    strip_shadow: bool = False,
) -> Image.Image:
    cw, ch = crop_rgb.size
    pw, ph = cw + 8, ch + 8
    padded = Image.new("RGB", (pw, ph), bg)
    padded.paste(crop_rgb, (4, 4))
    px = padded.load()

    bg_mask = bytearray(pw * ph)
    q: deque[tuple[int, int]] = deque()
    for x in range(pw):
        for y in (0, ph - 1):
            idx = y * pw + x
            if not bg_mask[idx] and is_bg_gray(*px[x, y], bg, strip_shadow):
                bg_mask[idx] = 1
                q.append((x, y))
    for y in range(ph):
        for x in (0, pw - 1):
            idx = y * pw + x
            if not bg_mask[idx] and is_bg_gray(*px[x, y], bg, strip_shadow):
                bg_mask[idx] = 1
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < pw and 0 <= ny < ph:
                nidx = ny * pw + nx
                if not bg_mask[nidx] and is_bg_gray(*px[nx, ny], bg, strip_shadow):
                    bg_mask[nidx] = 1
                    q.append((nx, ny))

    if punch_interior:
        vis = bytearray(pw * ph)
        for y in range(ph):
            for x in range(pw):
                idx = y * pw + x
                if bg_mask[idx] or vis[idx]:
                    continue
                r, g, b = px[x, y]
                if max(abs(r - bg[0]), abs(g - bg[1]), abs(b - bg[2])) <= 11 and (max(r, g, b) - min(r, g, b)) <= 6:
                    cq: deque[tuple[int, int]] = deque([(x, y)])
                    vis[idx] = 1
                    comp: list[int] = []
                    while cq:
                        cx, cy = cq.popleft()
                        comp.append(cy * pw + cx)
                        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                            if 0 <= nx < pw and 0 <= ny < ph:
                                nidx = ny * pw + nx
                                if not bg_mask[nidx] and not vis[nidx]:
                                    nr, ng, nb = px[nx, ny]
                                    if (
                                        max(abs(nr - bg[0]), abs(ng - bg[1]), abs(nb - bg[2])) <= 11
                                        and (max(nr, ng, nb) - min(nr, ng, nb)) <= 6
                                    ):
                                        vis[nidx] = 1
                                        cq.append((nx, ny))
                    if len(comp) >= 24:
                        for cidx in comp:
                            bg_mask[cidx] = 1

    out = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    opx = out.load()
    for y in range(ph):
        ro = y * pw
        for x in range(pw):
            if not bg_mask[ro + x]:
                r, g, b = px[x, y]
                opx[x, y] = (r, g, b, 255)

    # 1-pass anti-halo de-matte on opaque edge pixels adjacent to removed gray background
    for y in range(1, ph - 1):
        ro = y * pw
        for x in range(1, pw - 1):
            if bg_mask[ro + x]:
                continue
            adj_bg = (
                bg_mask[ro + x - 1]
                or bg_mask[ro + x + 1]
                or bg_mask[(y - 1) * pw + x]
                or bg_mask[(y + 1) * pw + x]
            )
            if not adj_bg:
                continue
            r, g, b = px[x, y]
            diff = max(abs(r - bg[0]), abs(g - bg[1]), abs(b - bg[2]))
            chroma = max(r, g, b) - min(r, g, b)
            if diff <= 34 and chroma <= 16:
                alpha_f = max(0.0, min(1.0, (diff - 10.0) / 24.0))
                if alpha_f <= 0.12:
                    opx[x, y] = (0, 0, 0, 0)
                else:
                    nr = max(0, min(255, round((r - bg[0] * (1.0 - alpha_f)) / alpha_f)))
                    ng = max(0, min(255, round((g - bg[1] * (1.0 - alpha_f)) / alpha_f)))
                    nb = max(0, min(255, round((b - bg[2] * (1.0 - alpha_f)) / alpha_f)))
                    opx[x, y] = (nr, ng, nb, round(alpha_f * 255))

    unpadded = out.crop((4, 4, pw - 4, ph - 4))
    bb = unpadded.getchannel("A").point(lambda v: 255 if v > 16 else 0).getbbox()
    return unpadded.crop(bb) if bb else unpadded


def extract_neutral_gray_grid(
    src_path: Path,
    grid_rows: int,
    grid_cols: int,
    flip_rows: set[int],
    punch_interior: bool = False,
    strip_shadow: bool = False,
) -> list[list[Image.Image]]:
    img = Image.open(src_path).convert("RGB")
    w, h = img.size
    px = img.load()
    corners = [px[x, y] for x in (4, w - 5) for y in (4, h - 5)]
    bg = (
        int(median(c[0] for c in corners)),
        int(median(c[1] for c in corners)),
        int(median(c[2] for c in corners)),
    )

    row_cnt = [0] * h
    for y in range(h):
        c = 0
        for x in range(0, w, 2):
            if not is_bg_gray(*px[x, y], bg):
                c += 1
        row_cnt[y] = c
    rcuts = [0]
    for r in range(1, grid_rows):
        ideal = int(round(r * h / grid_rows))
        lo = max(rcuts[-1] + 20, ideal - int(h * 0.05))
        hi = min(h - 20, ideal + int(h * 0.05))
        rcuts.append(min(range(lo, hi), key=lambda y: row_cnt[y]))
    rcuts.append(h)

    grid: list[list[Image.Image]] = []
    for r in range(grid_rows):
        y0, y1 = rcuts[r], rcuts[r + 1]
        col_cnt = [0] * w
        for x in range(w):
            c = 0
            for y in range(y0, y1, 2):
                if not is_bg_gray(*px[x, y], bg):
                    c += 1
            col_cnt[x] = c
        ccuts = [0]
        for ci in range(1, grid_cols):
            ideal = int(round(ci * w / grid_cols))
            lo = max(ccuts[-1] + 20, ideal - int(w * 0.05))
            hi = min(w - 20, ideal + int(w * 0.05))
            ccuts.append(min(range(lo, hi), key=lambda x: col_cnt[x]))
        ccuts.append(w)

        row_cells: list[Image.Image] = []
        for ci in range(grid_cols):
            crop = img.crop((ccuts[ci], y0, ccuts[ci + 1], y1))
            cleaned = remove_gray_background(
                crop,
                bg,
                punch_interior=punch_interior,
                strip_shadow=strip_shadow,
            )
            if r in flip_rows:
                cleaned = cleaned.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            row_cells.append(cleaned)
        grid.append(row_cells)
    return grid


def build_grid_enemy_sheet(spec: dict) -> dict:
    src_path = resolve_raw_path(spec["sourceImage"])
    assert src_path.exists(), f"Missing enemy sheet image: {src_path}"

    raw_grid = extract_neutral_gray_grid(
        src_path,
        int(spec["gridRows"]),
        int(spec["gridCols"]),
        set(spec.get("flipRows") or []),
        punch_interior=bool(spec.get("punchInterior", False)),
        strip_shadow=bool(spec.get("stripGroundShadow", False)),
    )

    clip_defs: list[dict] = spec["clipMapping"]
    atlas_rows_list: list[list[Image.Image]] = []
    clips: list[dict] = []

    for cdef in clip_defs:
        frames = [raw_grid[int(cdef["srcRow"])][int(ci)] for ci in cdef["cols"]]
        if "shareRow" in cdef:
            atlas_row = int(cdef["shareRow"])
        else:
            atlas_row = len(atlas_rows_list)
            atlas_rows_list.append(frames)
        indices = list(range(len(frames)))
        clips.append(
            {
                "id": cdef["id"],
                "label": cdef["label"],
                "row": atlas_row,
                "allFrames": indices,
                "recommendedFrames": indices,
                "defaultFps": int(cdef["fps"]),
                "loop": cdef["loop"],
            }
        )

    max_dim = max(max(im.size[0], im.size[1]) for frames in atlas_rows_list for im in frames)
    scale = min(1.0, float(MAX_ART_DIM) / float(max(max_dim, 1)))
    num_atlas_rows = len(atlas_rows_list)
    atlas = Image.new("RGBA", (CELL_W * COLS, CELL_H * num_atlas_rows), (0, 0, 0, 0))
    anchor_y_rows: list[int] = spec["anchorYRows"]

    for r, frames in enumerate(atlas_rows_list):
        ay = anchor_y_rows[r] if r < len(anchor_y_rows) else ANCHOR_Y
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
    build_portrait(atlas_rows_list[0][0], portrait_path)

    idle_cell = atlas.crop((0, 0, CELL_W, CELL_H))
    idle_bbox = idle_cell.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
    idle_h = (idle_bbox[3] - idle_bbox[1]) if idle_bbox else CELL_H
    boss_mul = 1.15 if spec["id"].startswith("boss_") else 1.0
    target_world_h = float(spec["targetWorldH"])
    display_scale = round(target_world_h / ((idle_h / float(CELL_H)) * BASE_ENEMY_WORLD_H * boss_mul), 3)
    standing_height = round(target_world_h + 0.6, 2)
    verified_world_h = (idle_h / float(CELL_H)) * BASE_ENEMY_WORLD_H * boss_mul * display_scale

    counts = [len(f) for f in atlas_rows_list]
    size_kb = sheet_path.stat().st_size / 1024.0
    print(
        f"Sliced {spec['id']:18s} <- {spec['sourceImage']} | "
        f"rows={counts} idle_h={idle_h:3d}px disp={display_scale:.3f} worldH={verified_world_h:.2f} ({size_kb:5.1f} KB)"
    )

    return {
        "id": spec["id"],
        "visualKind": spec["visualKind"],
        "name": spec["name"],
        "sourceFolder": spec["sourceImage"],
        "imageUrl": f"./assets/sprites/enemies/{sheet_name}",
        "portraitUrl": f"./assets/sprites/enemies/{portrait_name}",
        "cols": COLS,
        "rows": num_atlas_rows,
        "displayScale": display_scale,
        "standingHeight": standing_height,
        "clips": clips,
    }


def build_enemy_sheet(spec: dict) -> dict:
    if "sourceImage" in spec:
        return build_grid_enemy_sheet(spec)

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
