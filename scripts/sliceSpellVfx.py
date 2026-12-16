#!/usr/bin/env python3
"""Pack all 201 spell animation rows (12 cantrips + 38 L1 + 151 L2–L6) into clean horizontal WebP strips.

Reads raw frames from gemini_generated_image_* directories (leaving all source files untouched),
splits fused horizontal/vertical frames, filters tiny stray edge fragments, cleans dark
premultiplied halos while preserving crisp pixel art, scales uniformly to fit 256x256 cells,
and writes to public/assets/sprites/spells/:
  - <spell_id>.webp (256 * frameCount x 256 horizontal strip)
  - spell_vfx.json (manifest v1 describing all 201 spell animations & 3D placement hints)

Pure Python 3 + Pillow (no numpy dependency).
"""

from __future__ import annotations

from collections import deque
import json
from pathlib import Path
from statistics import median
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "sprites" / "spells"


def resolve_raw_path(rel: str | Path) -> Path:
    p = ROOT / rel
    return p if p.exists() else ROOT / "raw_archive" / rel

CELL_SIZE = 256
MAX_ART_DIM = 240

SPELL_VFX_SPECS = [
    # --- gemini_generated_image_og3apuog3apuog3a_4 ---
    {
        "id": "chromatic_orb",
        "name": "Chromatic Orb",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a_4/row_00",
        "placement": "phased",
        "worldScale": 8.2,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e879f9",
        "note": "Phased sphere: caster hands charge (f1-f4) -> release step (f5) -> long flight (f6 pulse) -> target detonation (f6-f8).",
        "phases": [
            {
                "frames": [0, 1, 2, 3],
                "fps": 13,
                "tStart": 0.0,
                "tEnd": 0.0,
                "scaleStart": 0.48,
                "scaleEnd": 0.62,
                "orient": "none",
            },
            {
                "frames": [4],
                "duration": 0.09,
                "tStart": 0.12,
                "tEnd": 0.18,
                "scaleStart": 0.68,
                "scaleEnd": 0.74,
                "orient": "aim",
            },
            {
                "frames": [5],
                "speed": 34,
                "minDuration": 0.46,
                "maxDuration": 0.72,
                "tStart": 0.18,
                "tEnd": 1.0,
                "arcHeight": 0.85,
                "scaleStart": 0.76,
                "scaleEnd": 0.84,
                "orient": "aim",
                "pulseAmp": 0.09,
                "bobAmp": 0.16,
            },
            {
                "frames": [5, 6, 7],
                "fps": 11,
                "duration": 0.28,
                "tStart": 1.0,
                "tEnd": 1.0,
                "scaleStart": 0.94,
                "scaleEnd": 1.15,
                "orient": "none",
                "impactRing": True,
                "fadeOut": True,
            },
        ],
    },
    {
        "id": "witch_bolt",
        "name": "Witch Bolt",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a_4/row_01",
        "placement": "beam_span",
        "worldScale": 6.5,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#818cf8",
        "note": "Crackling blue-violet lightning tether arc.",
    },
    {
        "id": "ray_of_sickness",
        "name": "Ray of Sickness",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a_4/row_02",
        "placement": "phased",
        "worldScale": 6.8,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#84cc16",
        "note": "Phased toxic ray: hand charge (f1-f2) -> venomous beam (f3-f6) -> acid splash impact (f7-f8).",
        "phases": [
            {
                "frames": [0],
                "duration": 0.11,
                "tStart": 0.0,
                "tEnd": 0.0,
                "scaleStart": 0.52,
                "scaleEnd": 0.62,
                "orient": "none",
            },
            {
                "frames": [1],
                "duration": 0.08,
                "tStart": 0.10,
                "tEnd": 0.16,
                "scaleStart": 0.68,
                "scaleEnd": 0.74,
                "orient": "aim",
            },
            {
                "frames": [2, 3, 4, 5],
                "fps": 13,
                "duration": 0.34,
                "tStart": 0.0,
                "tEnd": 1.0,
                "orient": "beam",
            },
            {
                "frames": [6, 7],
                "fps": 10,
                "duration": 0.24,
                "tStart": 1.0,
                "tEnd": 1.0,
                "scaleStart": 1.05,
                "scaleEnd": 1.15,
                "orient": "flip_x",
                "groundAnchor": True,
                "impactRing": True,
                "fadeOut": True,
            },
        ],
    },
    {
        "id": "hellish_rebuke",
        "name": "Hellish Rebuke",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a_4/row_03",
        "placement": "target_grounded",
        "worldScale": 9.0,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#f97316",
        "note": "Hellfire pillar erupting under the attacker.",
    },
    # --- gemini_generated_image_og3apuog3apuog3a_1 ---
    {
        "id": "inflict_wounds",
        "name": "Inflict Wounds",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a_1/row_00",
        "placement": "target_center",
        "worldScale": 8.0,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "flipTowardsTarget": True,
        "tintColor": "#9333ea",
        "note": "Dark-violet necrotic claw slash burst.",
    },
    {
        "id": "burning_hands",
        "name": "Burning Hands",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a_1/row_01",
        "placement": "phased",
        "worldScale": 9.2,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fb923c",
        "note": "Phased fire sweep: hand spark (f1) -> sweeping flame arc (f2-f4) -> ground eruption (f5-f8).",
        "phases": [
            {
                "frames": [0],
                "duration": 0.09,
                "tStart": 0.0,
                "tEnd": 0.0,
                "scaleStart": 0.48,
                "scaleEnd": 0.56,
                "orient": "none",
            },
            {
                "frames": [1, 2, 3],
                "fps": 13,
                "duration": 0.24,
                "tStart": 0.16,
                "tEnd": 0.85,
                "arcHeight": 0.6,
                "scaleStart": 0.78,
                "scaleEnd": 1.0,
                "orient": "flip_x",
            },
            {
                "frames": [4, 5, 6, 7],
                "fps": 12,
                "duration": 0.36,
                "tStart": 1.0,
                "tEnd": 1.0,
                "scaleStart": 1.05,
                "scaleEnd": 1.2,
                "orient": "none",
                "groundAnchor": True,
                "impactRing": True,
                "fadeOut": True,
            },
        ],
    },
    {
        "id": "thunderous_smite",
        "name": "Thunderous Smite",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a_1/row_02",
        "placement": "target_grounded",
        "worldScale": 10.5,
        "defaultFps": 15,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Thunderbolt slam sending sonic ground shockwaves.",
    },
    {
        "id": "hex",
        "name": "Hex",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a_1/row_03",
        "placement": "phased",
        "worldScale": 7.8,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e11d48",
        "note": "Phased curse: crimson eye summon (f1-f3) -> dark curse dart flight (f4) -> target hex lock (f5-f7).",
        "phases": [
            {
                "frames": [0, 1, 2],
                "fps": 12,
                "duration": 0.24,
                "tStart": 0.0,
                "tEnd": 0.0,
                "scaleStart": 0.52,
                "scaleEnd": 0.68,
                "orient": "flip_x",
            },
            {
                "frames": [3],
                "speed": 42,
                "minDuration": 0.28,
                "maxDuration": 0.48,
                "tStart": 0.14,
                "tEnd": 1.0,
                "arcHeight": 0.6,
                "scaleStart": 0.78,
                "scaleEnd": 0.86,
                "orient": "aim",
                "pulseAmp": 0.07,
            },
            {
                "frames": [4, 5, 6],
                "fps": 11,
                "duration": 0.29,
                "tStart": 1.0,
                "tEnd": 1.0,
                "scaleStart": 0.95,
                "scaleEnd": 1.12,
                "orient": "none",
                "impactRing": True,
                "fadeOut": True,
            },
        ],
    },
    # --- gemini_generated_image_og3apuog3apuog3a ---
    {
        "id": "entangle",
        "name": "Entangle",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a/row_00",
        "placement": "aoe_grounded",
        "worldScale": 11.5,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#22c55e",
        "note": "Erupting thorny vines and leaves.",
    },
    {
        "id": "hail_of_thorns",
        "name": "Hail of Thorns",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a/row_01",
        "placement": "phased",
        "worldScale": 11.0,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Phased thorn rain: overhead volley descent (f1-f3) -> ground shard burst (f4-f7).",
        "phases": [
            {
                "frames": [0, 1, 2],
                "fps": 11,
                "duration": 0.28,
                "tStart": 0.78,
                "tEnd": 1.0,
                "yStartOffset": 11.5,
                "yEndOffset": 1.2,
                "scaleStart": 0.9,
                "scaleEnd": 1.05,
                "orient": "flip_x",
            },
            {
                "frames": [3, 4, 5, 6],
                "fps": 12,
                "duration": 0.34,
                "tStart": 1.0,
                "tEnd": 1.0,
                "scaleStart": 1.05,
                "scaleEnd": 1.18,
                "orient": "none",
                "groundAnchor": True,
                "impactRing": True,
                "fadeOut": True,
            },
        ],
    },
    {
        "id": "thunderwave",
        "name": "Thunderwave",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a/row_02",
        "placement": "phased",
        "worldScale": 9.5,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#7dd3fc",
        "note": "Phased sonic blast: hand vortex (f1-f2) -> concussive shockwave surge (f3-f6) -> wind ribbons (f7-f8).",
        "phases": [
            {
                "frames": [0, 1],
                "fps": 13,
                "duration": 0.16,
                "tStart": 0.0,
                "tEnd": 0.08,
                "scaleStart": 0.58,
                "scaleEnd": 0.74,
                "orient": "flip_x",
            },
            {
                "frames": [2, 3, 4, 5],
                "fps": 13,
                "duration": 0.34,
                "tStart": 0.14,
                "tEnd": 0.88,
                "scaleStart": 0.88,
                "scaleEnd": 1.18,
                "orient": "aim",
                "impactRing": True,
            },
            {
                "frames": [6, 7],
                "fps": 12,
                "duration": 0.18,
                "tStart": 0.88,
                "tEnd": 1.0,
                "scaleStart": 1.05,
                "scaleEnd": 1.12,
                "orient": "flip_x",
                "fadeOut": True,
            },
        ],
    },
    {
        "id": "arms_of_hadar",
        "name": "Arms of Hadar",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a/row_03",
        "placement": "aoe_grounded",
        "worldScale": 11.5,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#7e22ce",
        "note": "Grasping eldritch purple tendrils bursting from void.",
    },
    # --- gemini_generated_image_j4dk34j4dk34j4dk ---
    {
        "id": "feather_fall",
        "name": "Feather Fall",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk/row_00",
        "placement": "target_center",
        "worldScale": 8.0,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e2e8f0",
        "note": "Soft drifting white feathers & air cushion.",
    },
    {
        "id": "jump",
        "name": "Jump",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk/row_01",
        "placement": "target_grounded",
        "worldScale": 8.5,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Upward spring burst with emerald-lime arcs.",
    },
    {
        "id": "longstrider",
        "name": "Longstrider",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk/row_02",
        "placement": "target_center",
        "worldScale": 8.5,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "flipTowardsTarget": True,
        "tintColor": "#2dd4bf",
        "note": "Swift teal wind-stream trail.",
    },
    {
        "id": "sanctuary",
        "name": "Sanctuary",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk/row_03",
        "placement": "target_grounded",
        "worldScale": 9.0,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Golden lattice sanctuary barrier dome.",
    },
    # --- gemini_generated_image_j4dk34j4dk34j4dk_1 ---
    {
        "id": "faerie_fire",
        "name": "Faerie Fire",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_1/row_00",
        "placement": "aoe_center",
        "worldScale": 11.0,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Sparkling cyan-violet faerie starlight burst.",
    },
    {
        "id": "shield_of_faith",
        "name": "Shield of Faith",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_1/row_01",
        "placement": "target_center",
        "worldScale": 8.0,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Radiant golden ward sigil.",
    },
    {
        "id": "mage_armor",
        "name": "Mage Armor",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_1/row_02",
        "placement": "target_center",
        "worldScale": 8.5,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#22d3ee",
        "note": "Runic cyan-gold arcane armor ring.",
    },
    {
        "id": "false_life",
        "name": "False Life",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_1/row_03",
        "placement": "target_grounded",
        "worldScale": 8.5,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#94a3b8",
        "note": "Spectral wraith essence bolstering vitality.",
    },
    # --- gemini_generated_image_j4dk34j4dk34j4dk_2 ---
    {
        "id": "goodberry",
        "name": "Goodberry",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_2/row_00",
        "placement": "target_center",
        "worldScale": 6.8,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#ef4444",
        "note": "Golden-sparkling enchanted berry sprig.",
    },
    {
        "id": "hunters_mark",
        "name": "Hunter's Mark",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_2/row_01",
        "placement": "target_center",
        "worldScale": 7.5,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#f97316",
        "note": "Crimson-orange hunter crosshair reticle.",
    },
    {
        "id": "zephyr_strike",
        "name": "Zephyr Strike",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_2/row_02",
        "placement": "target_grounded",
        "worldScale": 9.0,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "flipTowardsTarget": True,
        "tintColor": "#38bdf8",
        "note": "High-speed cyan wind dash trail & gold sparks.",
    },
    {
        "id": "heroism",
        "name": "Heroism",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_2/row_03",
        "placement": "target_grounded",
        "worldScale": 8.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#f59e0b",
        "note": "Blazing golden heroic aura crown.",
    },
    # --- gemini_generated_image_j4dk34j4dk34j4dk_3 ---
    {
        "id": "fog_cloud",
        "name": "Fog Cloud",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_3/row_00",
        "placement": "aoe_grounded",
        "worldScale": 13.0,
        "defaultFps": 10,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#cbd5e1",
        "note": "Billowing swirling fog bank.",
    },
    {
        "id": "grease",
        "name": "Grease",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_3/row_01",
        "placement": "aoe_ground_flat",
        "worldScale": 14.0,
        "defaultFps": 10,
        "groundAnchor": False,
        "flatOnGround": True,
        "tintColor": "#a16207",
        "note": "Bubbling slick amber-brown grease pool.",
    },
    {
        "id": "sleep",
        "name": "Sleep",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_3/row_02",
        "placement": "aoe_center",
        "worldScale": 11.5,
        "defaultFps": 11,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#8b5cf6",
        "note": "Dreamy indigo-violet starlight slumber cloud.",
    },
    {
        "id": "silent_image",
        "name": "Silent Image",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_3/row_03",
        "placement": "target_grounded",
        "worldScale": 8.8,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Shimmering cyan-violet holographic phantom.",
    },
    # --- gemini_generated_image_j4dk34j4dk34j4dk_4 ---
    {
        "id": "command",
        "name": "Command",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_4/row_00",
        "placement": "target_center",
        "worldScale": 8.2,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#ef4444",
        "note": "Runic gold-crimson imperative decree crest.",
    },
    {
        "id": "bane",
        "name": "Bane",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_4/row_01",
        "placement": "aoe_center",
        "worldScale": 10.5,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#a855f7",
        "note": "Dark violet malefic curse eye burst.",
    },
    {
        "id": "hideous_laughter",
        "name": "Tasha's Hideous Laughter",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_4/row_02",
        "placement": "target_center",
        "worldScale": 8.2,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#d946ef",
        "note": "Glowing magenta laughing masks & rings.",
    },
    {
        "id": "charm_person",
        "name": "Charm Person",
        "sourceFolder": "gemini_generated_image_j4dk34j4dk34j4dk_4/row_03",
        "placement": "target_center",
        "worldScale": 7.8,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#f472b6",
        "note": "Rose-gold enchanting heart aura.",
    },
    # =====================================================================
    # Milestone 11.6 — Cantrip VFX (existing game cantrips only).
    # Source: uploaded 5e cantrip sheet folders gemini_generated_image{,_1.._8}
    # (_12 is a byte-identical duplicate of _4 and is ignored).
    # =====================================================================
    # --- gemini_generated_image ---
    {
        "id": "eldritch_blast",
        "name": "Eldritch Blast",
        "sourceFolder": "gemini_generated_image/row_00",
        "placement": "phased",
        "worldScale": 9.8,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#c026d3",
        "note": "Phased eldritch beam: hand vortex charge (f1-f2) -> crackling bolt flight (f3-f4) -> force burst & rune ring (f5-f7).",
        "phases": [
            {
                "frames": [0, 1],
                "fps": 12,
                "tStart": 0.0,
                "tEnd": 0.0,
                "scaleStart": 0.46,
                "scaleEnd": 0.6,
                "orient": "none",
            },
            {
                "frames": [2, 3],
                "fps": 14,
                "speed": 44,
                "minDuration": 0.24,
                "maxDuration": 0.5,
                "tStart": 0.08,
                "tEnd": 1.0,
                "scaleStart": 0.72,
                "scaleEnd": 0.8,
                "orient": "aim",
                "pulseAmp": 0.06,
            },
            {
                "frames": [4, 5, 6],
                "fps": 12,
                "duration": 0.3,
                "tStart": 1.0,
                "tEnd": 1.0,
                "scaleStart": 0.92,
                "scaleEnd": 1.1,
                "orient": "none",
                "impactRing": True,
                "fadeOut": True,
            },
        ],
    },
    {
        "id": "toll_the_dead",
        "name": "Toll the Dead",
        "sourceFolder": "gemini_generated_image/row_02",
        "placement": "target_center",
        "worldScale": 10.5,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#6b21a8",
        "note": "Dolorous spectral bell tolls over the target with skull wisps.",
    },
    {
        "id": "booming_blade",
        "name": "Booming Blade",
        "sourceFolder": "gemini_generated_image_4/row_03",
        "placement": "target_center",
        "worldScale": 10.2,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Electric-blue thunderous shockwave rings sheathing and bursting around the struck foe.",
    },
    # --- gemini_generated_image_1 ---
    {
        "id": "guidance",
        "name": "Guidance",
        "sourceFolder": "gemini_generated_image_1/row_00",
        "placement": "target_grounded",
        "worldScale": 10.5,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Golden divine rune rising from a glowing sigil around the ally.",
    },
    # --- gemini_generated_image_2 ---
    {
        "id": "fire_bolt",
        "name": "Fire Bolt",
        "sourceFolder": "gemini_generated_image_2/row_00",
        "placement": "phased",
        "worldScale": 9.6,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#ff7b29",
        "note": "Phased fire mote: hand ember swirl (f1-f2) -> streaking bolt flight (f3-f4) -> fiery explosion & smoke (f5-f7).",
        "phases": [
            {
                "frames": [0, 1],
                "fps": 12,
                "tStart": 0.0,
                "tEnd": 0.0,
                "scaleStart": 0.46,
                "scaleEnd": 0.6,
                "orient": "none",
            },
            {
                "frames": [2, 3],
                "fps": 14,
                "speed": 40,
                "minDuration": 0.26,
                "maxDuration": 0.55,
                "tStart": 0.08,
                "tEnd": 1.0,
                "arcHeight": 0.6,
                "scaleStart": 0.7,
                "scaleEnd": 0.78,
                "orient": "aim",
                "bobAmp": 0.08,
            },
            {
                "frames": [4, 5, 6],
                "fps": 12,
                "duration": 0.3,
                "tStart": 1.0,
                "tEnd": 1.0,
                "scaleStart": 0.92,
                "scaleEnd": 1.12,
                "orient": "none",
                "impactRing": True,
                "fadeOut": True,
            },
        ],
    },
    {
        "id": "ray_of_frost",
        "name": "Ray of Frost",
        "sourceFolder": "gemini_generated_image_2/row_01",
        "placement": "phased",
        "worldScale": 9.6,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#7dd3fc",
        "note": "Phased frost ray: chill mist gather (f1) -> ringed ice lance forms (f2) -> lance flight (f3-f4) -> frost shatter & mist (f5-f7).",
        "phases": [
            {
                "frames": [0],
                "duration": 0.1,
                "tStart": 0.0,
                "tEnd": 0.0,
                "scaleStart": 0.46,
                "scaleEnd": 0.56,
                "orient": "none",
            },
            {
                "frames": [1],
                "duration": 0.09,
                "tStart": 0.06,
                "tEnd": 0.12,
                "scaleStart": 0.64,
                "scaleEnd": 0.7,
                "orient": "aim",
            },
            {
                "frames": [2, 3],
                "fps": 14,
                "speed": 46,
                "minDuration": 0.22,
                "maxDuration": 0.48,
                "tStart": 0.12,
                "tEnd": 1.0,
                "scaleStart": 0.74,
                "scaleEnd": 0.8,
                "orient": "aim",
            },
            {
                "frames": [4, 5, 6],
                "fps": 11,
                "duration": 0.32,
                "tStart": 1.0,
                "tEnd": 1.0,
                "scaleStart": 0.92,
                "scaleEnd": 1.1,
                "orient": "none",
                "impactRing": True,
                "fadeOut": True,
            },
        ],
    },
    {
        "id": "shocking_grasp",
        "name": "Shocking Grasp",
        "sourceFolder": "gemini_generated_image_2/row_02",
        "bandSplit": "top",
        "placement": "target_center",
        "worldScale": 9.4,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Crackling blue lightning discharge on touch (top band of merged source row).",
    },
    {
        "id": "sacred_flame",
        "name": "Sacred Flame",
        "sourceFolder": "gemini_generated_image_2/row_02",
        "bandSplit": "bottom",
        "placement": "target_grounded",
        "worldScale": 11.5,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#ffe47a",
        "note": "Radiant golden flame column descending onto the target (bottom band of merged source row).",
    },
    # --- gemini_generated_image_3 ---
    {
        "id": "minor_illusion",
        "name": "Minor Illusion",
        "sourceFolder": "gemini_generated_image_3/row_01",
        "placement": "target_grounded",
        "worldScale": 9.4,
        "defaultFps": 11,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#a78bfa",
        "note": "Shimmering illusory chest conjured from starry mist, then shattering.",
    },
    # --- gemini_generated_image_5 ---
    {
        "id": "thorn_whip",
        "name": "Thorn Whip",
        "sourceFolder": "gemini_generated_image_5/row_00",
        "placement": "target_grounded",
        "worldScale": 11.0,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#65a30d",
        "note": "Thorny vines erupt and coil around the target, then wither.",
    },
    {
        "id": "vicious_mockery",
        "name": "Vicious Mockery",
        "sourceFolder": "gemini_generated_image_5/row_03",
        "placement": "target_center",
        "worldScale": 10.4,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e11d48",
        "note": "Crimson psychic insult waves pulsing around the target.",
    },
    # --- gemini_generated_image_8 ---
    {
        "id": "chill_touch",
        "name": "Chill Touch",
        "sourceFolder": "gemini_generated_image_8/row_00",
        "placement": "target_center",
        "worldScale": 10.4,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "flipTowardsTarget": True,
        "tintColor": "#93c5fd",
        "note": "Ghostly skeletal hand clutches the target in spectral flame.",
    },
    # =====================================================================
    # Milestone 11.6 — Remaining 6 Level 1 Spells (100% L0 + L1 coverage).
    # =====================================================================
    # --- gemini_generated_image_4 ---
    {
        "id": "magic_missile",
        "name": "Magic Missile",
        "sourceFolder": "gemini_generated_image_4/row_00",
        "placement": "phased",
        "worldScale": 9.8,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#818cf8",
        "note": "Phased arcane darts: hand vortex charge (f1) -> 3 homing darts curving in flight (f2-f5) -> triple starburst detonation (f6-f8).",
        "phases": [
            {
                "frames": [0],
                "duration": 0.11,
                "tStart": 0.0,
                "tEnd": 0.0,
                "scaleStart": 0.48,
                "scaleEnd": 0.62,
                "orient": "none",
            },
            {
                "frames": [1, 2, 3, 4],
                "fps": 13,
                "speed": 40,
                "minDuration": 0.3,
                "maxDuration": 0.56,
                "tStart": 0.08,
                "tEnd": 1.0,
                "arcHeight": 0.9,
                "scaleStart": 0.74,
                "scaleEnd": 0.86,
                "orient": "aim",
                "bobAmp": 0.1,
            },
            {
                "frames": [5, 6, 7],
                "fps": 12,
                "duration": 0.3,
                "tStart": 1.0,
                "tEnd": 1.0,
                "scaleStart": 0.94,
                "scaleEnd": 1.15,
                "orient": "none",
                "impactRing": True,
                "fadeOut": True,
            },
        ],
    },
    {
        "id": "shield",
        "name": "Shield",
        "sourceFolder": "gemini_generated_image_4/row_01",
        "frameGroups": [0, 1, 2, 3, 4, 5, 6, {"indices": [7, 8, 9], "gap": 14}],
        "placement": "target_grounded",
        "worldScale": 10.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Translucent arcane hex-barrier dome materializing, deflecting an incoming blow, and shattering.",
    },
    # --- gemini_generated_image_6 ---
    {
        "id": "cure_wounds",
        "name": "Cure Wounds",
        "sourceFolder": "gemini_generated_image_6/row_00",
        "placement": "target_grounded",
        "worldScale": 10.6,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Swirling emerald restorative vortex rising into gentle healing light.",
    },
    {
        "id": "healing_word",
        "name": "Healing Word",
        "sourceFolder": "gemini_generated_image_6/row_01",
        "frameGroups": [0, {"indices": [1, 2], "gap": 22}, {"indices": [3, 4], "gap": 18}, 5, 6, 7, 8, 9],
        "placement": "target_center",
        "worldScale": 10.4,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Resonant golden sound waves chiming into a healing burst and rising sparkles.",
    },
    {
        "id": "guiding_bolt",
        "name": "Guiding Bolt",
        "sourceFolder": "gemini_generated_image_6/row_02",
        "placement": "phased",
        "worldScale": 10.0,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Phased radiant lance: golden flare charge (f1) -> blazing bolt flight (f2-f4) -> blinding starburst detonation (f5-f8).",
        "phases": [
            {
                "frames": [0],
                "duration": 0.11,
                "tStart": 0.0,
                "tEnd": 0.0,
                "scaleStart": 0.48,
                "scaleEnd": 0.62,
                "orient": "none",
            },
            {
                "frames": [1, 2, 3],
                "fps": 14,
                "speed": 44,
                "minDuration": 0.24,
                "maxDuration": 0.52,
                "tStart": 0.08,
                "tEnd": 1.0,
                "arcHeight": 0.5,
                "scaleStart": 0.74,
                "scaleEnd": 0.84,
                "orient": "aim",
            },
            {
                "frames": [4, 5, 6, 7],
                "fps": 12,
                "duration": 0.34,
                "tStart": 1.0,
                "tEnd": 1.0,
                "scaleStart": 0.96,
                "scaleEnd": 1.16,
                "orient": "none",
                "impactRing": True,
                "fadeOut": True,
            },
        ],
    },
    {
        "id": "bless",
        "name": "Bless",
        "sourceFolder": "gemini_generated_image_6/row_03",
        "minDim": 30,
        "placement": "target_grounded",
        "worldScale": 11.2,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Golden runic sigil rising into a radiant blessing pillar and shimmering halo.",
    },

    # === LEVEL 2–6 SPELLS (151 strips -> 100% L0–L6 coverage) ===
    # --- gemini_generated_image_gqtvkpgqtvkpgqtv (L2 batch 1) ---
    {
        "id": "scorching_ray",
        "name": "Scorching Ray",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 8.4,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#fb923c",
        "note": "Phased triplet: hand ignition (f0) -> blazing fire rays flight (f1-f4) -> searing burst (f5-f7).",
        "phases": [
            {"frames": [0], "duration": 0.1, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.5, "scaleEnd": 0.62, "orient": "none"},
            {"frames": [1, 2, 3, 4], "fps": 14, "speed": 46, "minDuration": 0.24, "maxDuration": 0.48, "tStart": 0.08, "tEnd": 1.0, "arcHeight": 0.35, "scaleStart": 0.78, "scaleEnd": 0.88, "orient": "aim"},
            {"frames": [5, 6, 7], "fps": 12, "duration": 0.3, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 0.96, "scaleEnd": 1.15, "orient": "none", "impactRing": True, "fadeOut": True},
        ],
    },
    {
        "id": "shatter",
        "name": "Shatter",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.2,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Resonant sonic shockwave rupturing crystal shards outward.",
    },
    {
        "id": "acid_arrow",
        "name": "Acid Arrow",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 8.4,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#84cc16",
        "note": "Phased venomous bolt: cauldron charge (f0-f1) -> hissing acid flight (f2-f4) -> corrosive splash (f5-f8).",
        "phases": [
            {"frames": [0, 1], "fps": 12, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.5, "scaleEnd": 0.62, "orient": "none"},
            {"frames": [2, 3, 4], "fps": 14, "speed": 42, "minDuration": 0.26, "maxDuration": 0.52, "tStart": 0.1, "tEnd": 1.0, "arcHeight": 0.55, "scaleStart": 0.78, "scaleEnd": 0.88, "orient": "aim"},
            {"frames": [5, 6, 7, 8], "fps": 12, "duration": 0.34, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 0.96, "scaleEnd": 1.15, "orient": "none", "impactRing": True, "fadeOut": True},
        ],
    },
    {
        "id": "spiritual_weapon",
        "name": "Spiritual Weapon",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.2,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Radiant spectral blade conjured beside the target to cleave.",
    },
    # --- gemini_generated_image_gqtvkpgqtvkpgqtv_1 ---
    {
        "id": "hold_person",
        "name": "Hold Person",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_1/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 9.8,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#c084fc",
        "note": "Violet ethereal shackles binding the target in stasis.",
    },
    {
        "id": "blindness_deafness",
        "name": "Blindness / Deafness",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_1/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 8.8,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#a855f7",
        "note": "Darkening eclipse sigil clouding the target's senses.",
    },
    {
        "id": "ray_of_enfeeblement",
        "name": "Ray of Enfeeblement",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_1/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 7.4,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#a855f7",
        "note": "Phased enervating beam: shadow gather (f0-f1) -> sapping beam (f2-f5) -> drain burst (f6-f7).",
        "phases": [
            {"frames": [0, 1], "fps": 12, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.52, "scaleEnd": 0.64, "orient": "none"},
            {"frames": [2, 3, 4, 5], "fps": 13, "duration": 0.36, "tStart": 0.0, "tEnd": 1.0, "orient": "beam"},
            {"frames": [6, 7], "fps": 10, "duration": 0.24, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 0.96, "scaleEnd": 1.12, "orient": "none", "impactRing": True, "fadeOut": True},
        ],
    },
    {
        "id": "crown_of_madness",
        "name": "Crown of Madness",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_1/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.0,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#f43f5e",
        "note": "Jagged iron-crimson circlet of frenzy manifesting over the victim.",
    },
    # --- gemini_generated_image_gqtvkpgqtvkpgqtv_2 ---
    {
        "id": "prayer_of_healing",
        "name": "Prayer of Healing",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_2/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.4,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Warm golden choir of restorative light enveloping the party.",
    },
    {
        "id": "aid",
        "name": "Aid",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_2/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 9.8,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Golden pillar of fortitude swelling an ally's vitality.",
    },
    {
        "id": "lesser_restoration",
        "name": "Lesser Restoration",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_2/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.4,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Emerald cleansing aura purging poison and affliction.",
    },
    {
        "id": "enhance_ability",
        "name": "Enhance Ability",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_2/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.6,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#f59e0b",
        "note": "Radiant totemic empowerment surge around an ally.",
    },
    # --- gemini_generated_image_gqtvkpgqtvkpgqtv_3 ---
    {
        "id": "misty_step",
        "name": "Misty Step",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_3/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 9.8,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#a5f3fc",
        "note": "Silver-cyan mist swirl teleporting the caster across the field.",
    },
    {
        "id": "mirror_image",
        "name": "Mirror Image",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_3/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 9.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#c084fc",
        "note": "Shimmering prismatic duplicates fanning around the caster.",
    },
    {
        "id": "pass_without_trace",
        "name": "Pass without Trace",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_3/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.2,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#64748b",
        "note": "Muted twilight veil cloaking footsteps and silhouettes.",
    },
    {
        "id": "blur",
        "name": "Blur",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_3/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.4,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#818cf8",
        "note": "Shifting distortion wave bending incoming strikes.",
    },
    # --- gemini_generated_image_gqtvkpgqtvkpgqtv_4 ---
    {
        "id": "darkness",
        "name": "Darkness",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_4/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.8,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#6366f1",
        "note": "Expanding sphere of magical shadow obscuring enemies.",
    },
    {
        "id": "web",
        "name": "Web",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_4/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_ground_flat",
        "worldScale": 12.0,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": True,
        "tintColor": "#e2e8f0",
        "note": "Sticky woven web canopy spreading across the battlefield floor.",
    },
    {
        "id": "spike_growth",
        "name": "Spike Growth",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_4/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#84cc16",
        "note": "Razor-sharp thorns erupting from the earth to snare foes.",
    },
    {
        "id": "see_invisibility",
        "name": "See Invisibility",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_4/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.0,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Luminous arcane eye revealing hidden threats and weak points.",
    },
    # --- gemini_generated_image_gqtvkpgqtvkpgqtv_5 ---
    {
        "id": "barkskin",
        "name": "Barkskin",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_5/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 9.8,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#22c55e",
        "note": "Ancient ironwood bark plates sheathing the ally's armor.",
    },
    {
        "id": "flaming_sphere",
        "name": "Flaming Sphere",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_5/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 10.6,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#f97316",
        "note": "Roaring rolling orb of elemental fire scorching adjacent foes.",
    },
    {
        "id": "gust_of_wind",
        "name": "Gust of Wind",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_5/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 10.0,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#7dd3fc",
        "note": "Phased gale blast: air vortex gather (f0-f1) -> sweeping wind torrent (f2-f4) -> impact burst (f5-f7).",
        "phases": [
            {"frames": [0, 1], "fps": 12, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.56, "scaleEnd": 0.68, "orient": "none"},
            {"frames": [2, 3, 4], "fps": 14, "duration": 0.28, "tStart": 0.14, "tEnd": 0.88, "arcHeight": 0.25, "scaleStart": 0.88, "scaleEnd": 1.05, "orient": "flip_x"},
            {"frames": [5, 6, 7], "fps": 12, "duration": 0.28, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 1.0, "scaleEnd": 1.15, "orient": "none", "impactRing": True, "fadeOut": True},
        ],
    },
    {
        "id": "warding_bond",
        "name": "Warding Bond",
        "sourceFolder": "gemini_generated_image_gqtvkpgqtvkpgqtv_5/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.4,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Paired platinum rings radiating a protective sanctuary aura.",
    },
    # --- gemini_generated_image_yvbv1ayvbv1ayvbv (L3 batch 1) ---
    {
        "id": "fireball",
        "name": "Fireball",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 11.5,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#f97316",
        "note": "Phased bead-to-blast: ember spark (f0) -> streaking fire bead (f1-f2) -> billowing inferno explosion (f3-f7).",
        "phases": [
            {"frames": [0], "duration": 0.1, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.45, "scaleEnd": 0.56, "orient": "none"},
            {"frames": [1, 2], "fps": 14, "speed": 38, "minDuration": 0.34, "maxDuration": 0.62, "tStart": 0.1, "tEnd": 1.0, "arcHeight": 1.25, "scaleStart": 0.66, "scaleEnd": 0.78, "orient": "aim"},
            {"frames": [3, 4, 5, 6, 7], "fps": 13, "duration": 0.44, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 1.0, "scaleEnd": 1.22, "orient": "none", "groundAnchor": True, "impactRing": True, "fadeOut": True},
        ],
    },
    {
        "id": "lightning_bolt",
        "name": "Lightning Bolt",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "beam_span",
        "worldScale": 7.6,
        "defaultFps": 16,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Seering 100 ft stroke of jagged high-voltage blue lightning.",
    },
    {
        "id": "call_lightning",
        "name": "Call Lightning",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.2,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Stormcloud pillar calling down a vertical thunderbolt strike.",
    },
    {
        "id": "minute_meteors",
        "name": "Melf's Minute Meteors",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 10.6,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fb923c",
        "note": "Phased meteor salvo: orbiting fire stones (f0-f1) -> arching meteor plunge (f2-f4) -> crater blast (f5-f7).",
        "phases": [
            {"frames": [0, 1], "fps": 12, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.56, "scaleEnd": 0.68, "orient": "none"},
            {"frames": [2, 3, 4], "fps": 14, "speed": 36, "minDuration": 0.34, "maxDuration": 0.62, "tStart": 0.1, "tEnd": 1.0, "arcHeight": 2.4, "scaleStart": 0.78, "scaleEnd": 0.92, "orient": "aim"},
            {"frames": [5, 6, 7], "fps": 12, "duration": 0.36, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 1.02, "scaleEnd": 1.2, "orient": "none", "groundAnchor": True, "impactRing": True, "fadeOut": True},
        ],
    },
    # --- gemini_generated_image_yvbv1ayvbv1ayvbv_1 ---
    {
        "id": "counterspell",
        "name": "Counterspell",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_1/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 15,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#818cf8",
        "note": "Shattering arcane negation glyph disrupting enemy spellcraft.",
    },
    {
        "id": "dispel_magic",
        "name": "Dispel Magic",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_1/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#60a5fa",
        "note": "Prismatic unraveling pulse stripping active buffs and wards.",
    },
    {
        "id": "mass_healing_word",
        "name": "Mass Healing Word",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_1/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.4,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Radiant golden chime waves uplifting every wounded ally.",
    },
    {
        "id": "spirit_guardians",
        "name": "Spirit Guardians",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_1/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 12.0,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Whirling halo of angelic guardians smiting surrounding foes.",
    },
    # --- gemini_generated_image_yvbv1ayvbv1ayvbv_2 ---
    {
        "id": "haste",
        "name": "Haste",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_2/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 15,
        "groundAnchor": False,
        "flatOnGround": False,
        "flipTowardsTarget": True,
        "tintColor": "#38bdf8",
        "note": "Blistering amber-cyan chronal blur doubling attack tempo.",
    },
    {
        "id": "slow",
        "name": "Slow",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_2/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.4,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#a855f7",
        "note": "Sluggish violet hourglass distortion dragging enemies down.",
    },
    {
        "id": "fly",
        "name": "Fly",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_2/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 9.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#bae6fd",
        "note": "Updraft of luminous wind wings lifting an ally aloft.",
    },
    {
        "id": "vampiric_touch",
        "name": "Vampiric Touch",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_2/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.2,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e11d48",
        "note": "Crimson necrotic talon draining life force back to the caster.",
    },
    # --- gemini_generated_image_yvbv1ayvbv1ayvbv_3 ---
    {
        "id": "hypnotic_pattern",
        "name": "Hypnotic Pattern",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_3/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.8,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e879f9",
        "note": "Twisting kaleidoscope ribbon entrancing clustered enemies.",
    },
    {
        "id": "fear",
        "name": "Fear",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_3/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.4,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#9333ea",
        "note": "Phantasmal terror visage erupting in a wave of panic.",
    },
    {
        "id": "sleet_storm",
        "name": "Sleet Storm",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_3/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.0,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#7dd3fc",
        "note": "Freezing tempest of jagged hail coating the ground in ice.",
    },
    {
        "id": "stinking_cloud",
        "name": "Stinking Cloud",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_3/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.8,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#84cc16",
        "note": "Noxious billowing yellow-green vapor cloud choking foes.",
    },
    # --- gemini_generated_image_yvbv1ayvbv1ayvbv_4 ---
    {
        "id": "conjure_animals",
        "name": "Conjure Animals",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_4/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 10.6,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Primal fey-emerald summoning circle unleashing spectral beasts.",
    },
    {
        "id": "plant_growth",
        "name": "Plant Growth",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_4/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.8,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#22c55e",
        "note": "Explosive thicket of emerald briars and giant blossoms.",
    },
    {
        "id": "animate_dead",
        "name": "Animate Dead",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_4/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 10.6,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#a855f7",
        "note": "Necromantic bone-purple fissure raising an undead thrall.",
    },
    {
        "id": "bestow_curse",
        "name": "Bestow Curse",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_4/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.4,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#9333ea",
        "note": "Shadowy branded hex rune latching onto the cursed enemy.",
    },
    # --- gemini_generated_image_yvbv1ayvbv1ayvbv_5 ---
    {
        "id": "thunder_step",
        "name": "Thunder Step",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_5/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.4,
        "defaultFps": 15,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Crackling thunderclap detonation blasting foes away on teleport.",
    },
    {
        "id": "magic_circle",
        "name": "Magic Circle",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_5/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.6,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Sacred runic cylinder warding the party against planar threats.",
    },
    {
        "id": "aura_of_vitality",
        "name": "Aura of Vitality",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_5/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.4,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Pulsing emerald-gold life ring sustaining wounded allies.",
    },
    {
        "id": "conjure_barrage",
        "name": "Conjure Barrage",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_5/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 10.8,
        "defaultFps": 15,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fbbf24",
        "note": "Phased arrow storm: bow draw gleam (f0-f1) -> multiplying sky volley (f2-f4) -> grounded rain burst (f5-f7).",
        "phases": [
            {"frames": [0, 1], "fps": 12, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.56, "scaleEnd": 0.68, "orient": "none"},
            {"frames": [2, 3, 4], "fps": 14, "speed": 42, "minDuration": 0.28, "maxDuration": 0.54, "tStart": 0.1, "tEnd": 1.0, "arcHeight": 2.0, "scaleStart": 0.84, "scaleEnd": 0.98, "orient": "aim"},
            {"frames": [5, 6, 7], "fps": 13, "duration": 0.34, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 1.02, "scaleEnd": 1.2, "orient": "none", "groundAnchor": True, "impactRing": True, "fadeOut": True},
        ],
    },
    # --- gemini_generated_image_yvbv1ayvbv1ayvbv_6 ---
    {
        "id": "hunger_of_hadar",
        "name": "Hunger of Hadar",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_6/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 12.0,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#7c3aed",
        "note": "Void-black starless sphere writhing with icy eldritch tendrils.",
    },
    {
        "id": "daylight",
        "name": "Daylight",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_6/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.8,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#fef08a",
        "note": "Blinding noon-sun burst bathing allies in purifying brilliance.",
    },
    {
        "id": "revivify",
        "name": "Revivify",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_6/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.6,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Resurgent diamond-gold pillar sparking life back into a fallen hero.",
    },
    {
        "id": "wind_wall",
        "name": "Wind Wall",
        "sourceFolder": "gemini_generated_image_yvbv1ayvbv1ayvbv_6/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.4,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#bae6fd",
        "note": "Howling vertical curtain of pressurized air hurling foes back.",
    },
    # --- gemini_generated_image_ond5dkond5dkond5 (L2-L4 pack) ---
    {
        "id": "fire_shield",
        "name": "Fire Shield",
        "sourceFolder": "gemini_generated_image_ond5dkond5dkond5/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 10.0,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#fb923c",
        "note": "Twin warm-and-chill flame mantle wreathing the caster.",
    },
    {
        "id": "ice_storm",
        "name": "Ice Storm",
        "sourceFolder": "gemini_generated_image_ond5dkond5dkond5/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.2,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#7dd3fc",
        "note": "Crashing boulders of glacial hail shattering across the arena.",
    },
    {
        "id": "wall_of_fire",
        "name": "Wall of Fire",
        "sourceFolder": "gemini_generated_image_ond5dkond5dkond5/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.0,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#f97316",
        "note": "Towering inferno curtain roaring upward from the battlefield floor.",
    },
    {
        "id": "vitriolic_sphere",
        "name": "Vitriolic Sphere",
        "sourceFolder": "gemini_generated_image_ond5dkond5dkond5/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 11.0,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#84cc16",
        "note": "Phased acid orb: glowing bead charge (f0-f1) -> streaking green sphere (f2-f4) -> grounded splash (f5-f7).",
        "phases": [
            {"frames": [0, 1], "fps": 12, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.5, "scaleEnd": 0.62, "orient": "none"},
            {"frames": [2, 3, 4], "fps": 14, "speed": 36, "minDuration": 0.34, "maxDuration": 0.62, "tStart": 0.1, "tEnd": 1.0, "arcHeight": 1.3, "scaleStart": 0.72, "scaleEnd": 0.86, "orient": "aim"},
            {"frames": [5, 6, 7], "fps": 12, "duration": 0.38, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 1.02, "scaleEnd": 1.22, "orient": "none", "groundAnchor": True, "impactRing": True, "fadeOut": True},
        ],
    },
    # --- gemini_generated_image_ond5dkond5dkond5_1 ---
    {
        "id": "banishment",
        "name": "Banishment",
        "sourceFolder": "gemini_generated_image_ond5dkond5dkond5_1/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.6,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#c084fc",
        "note": "Astral rift vortex sealing an enemy into a harmless demiplane.",
    },
    {
        "id": "dimension_door",
        "name": "Dimension Door",
        "sourceFolder": "gemini_generated_image_ond5dkond5dkond5_1/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.4,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#818cf8",
        "note": "Shimmering arcane doorway whisking the caster out of danger.",
    },
    {
        "id": "black_tentacles",
        "name": "Evard's Black Tentacles",
        "sourceFolder": "gemini_generated_image_ond5dkond5dkond5_1/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#7c3aed",
        "note": "Squirming mass of ebon tentacles erupting to crush & restrain foes.",
    },
    {
        "id": "greater_invisibility",
        "name": "Greater Invisibility",
        "sourceFolder": "gemini_generated_image_ond5dkond5dkond5_1/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 9.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#a5f3fc",
        "note": "Refractive prism veil vanishing an ally even mid-attack.",
    },
    # --- gemini_generated_image_8k7o348k7o348k7o ---
    {
        "id": "stoneskin",
        "name": "Stoneskin",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.0,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#d97706",
        "note": "Granite armor runes hardening an ally's flesh like living rock.",
    },
    {
        "id": "death_ward",
        "name": "Death Ward",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Luminous ivory-gold soul ward shielding against mortal blows.",
    },
    {
        "id": "freedom_of_movement",
        "name": "Freedom of Movement",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.6,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Fluid aqua rings slipping restraints and paralytic magic.",
    },
    {
        "id": "guardian_of_faith",
        "name": "Guardian of Faith",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.6,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Spectral armored sentinel smiting enemies who tread nearby.",
    },
    # --- gemini_generated_image_8k7o348k7o348k7o_1 ---
    {
        "id": "polymorph",
        "name": "Polymorph",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_1/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#c084fc",
        "note": "Swirling transmutation spiral warping the target's form.",
    },
    {
        "id": "confusion",
        "name": "Confusion",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_1/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.4,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e879f9",
        "note": "Chaotic psychic spiral scrambling enemy coordination.",
    },
    {
        "id": "staggering_smite",
        "name": "Staggering Smite",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_1/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 10.0,
        "defaultFps": 15,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#c084fc",
        "note": "Phased psychic cleave: blade glow (f0-f1) -> sweeping smite lunge (f2-f4) -> shock burst (f5-f7).",
        "phases": [
            {"frames": [0, 1], "fps": 12, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.56, "scaleEnd": 0.68, "orient": "none"},
            {"frames": [2, 3, 4], "fps": 14, "duration": 0.24, "tStart": 0.14, "tEnd": 0.86, "arcHeight": 0.35, "scaleStart": 0.88, "scaleEnd": 1.04, "orient": "flip_x"},
            {"frames": [5, 6, 7], "fps": 13, "duration": 0.3, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 1.02, "scaleEnd": 1.18, "orient": "none", "impactRing": True, "fadeOut": True},
        ],
    },
    {
        "id": "elemental_bane",
        "name": "Elemental Bane",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_1/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 9.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fb923c",
        "note": "Searing elemental brand stripping resistances from the target.",
    },
    # --- gemini_generated_image_8k7o348k7o348k7o_2 ---
    {
        "id": "blight",
        "name": "Blight",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_2/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.2,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#9333ea",
        "note": "Withering black-violet necrotic vortex draining moisture and life.",
    },
    {
        "id": "phantasmal_killer",
        "name": "Phantasmal Killer",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_2/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.4,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#dc2626",
        "note": "Nightmare stalker manifestation slashing the terrified victim.",
    },
    {
        "id": "sickening_radiance",
        "name": "Sickening Radiance",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_2/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#84cc16",
        "note": "Pale sickly green solar flare radiating exhausting corruption.",
    },
    {
        "id": "aura_of_life",
        "name": "Aura of Life",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_2/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.6,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Luminous sanctuary pulse shielding the party's maximum vitality.",
    },
    # --- gemini_generated_image_8k7o348k7o348k7o_3 ---
    {
        "id": "conjure_woodland_beings",
        "name": "Conjure Woodland Beings",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_3/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 10.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Glade portal summoning mischievous fey sprites to strike foes.",
    },
    {
        "id": "grasping_vine",
        "name": "Grasping Vine",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_3/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.2,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#22c55e",
        "note": "Thick thorny liana whipping out from the earth to lash foes.",
    },
    {
        "id": "arcane_eye",
        "name": "Arcane Eye",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_3/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 8.8,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "All-seeing hovering azure orb guiding allied strikes.",
    },
    {
        "id": "divination",
        "name": "Divination",
        "sourceFolder": "gemini_generated_image_8k7o348k7o348k7o_3/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.4,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Celestial oracle sigil blessing an ally with foresight.",
    },
    # --- gemini_generated_image_6qp1tr6qp1tr6qp1 ---
    {
        "id": "glyph_of_warding",
        "name": "Glyph of Warding",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.4,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Explosive inscribed floor sigil detonating in arcane lightning.",
    },
    {
        "id": "resilient_sphere",
        "name": "Otiluke's Resilient Sphere",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.6,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#60a5fa",
        "note": "Iridescent force-dome enclosing an ally in impenetrable glass.",
    },
    {
        "id": "shadow_of_moil",
        "name": "Shadow of Moil",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.4,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#7c3aed",
        "note": "Flame-like shroud of writhing abyssal shadows.",
    },
    {
        "id": "psychic_lance",
        "name": "Raulothim's Psychic Lance",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 9.0,
        "defaultFps": 15,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e879f9",
        "note": "Phased mental spear: brow focus (f0-f1) -> magenta lance beam (f2-f4) -> psychic shatter (f5-f7).",
        "phases": [
            {"frames": [0, 1], "fps": 12, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.52, "scaleEnd": 0.64, "orient": "none"},
            {"frames": [2, 3, 4], "fps": 15, "duration": 0.32, "tStart": 0.0, "tEnd": 1.0, "orient": "beam"},
            {"frames": [5, 6, 7], "fps": 12, "duration": 0.28, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 0.98, "scaleEnd": 1.18, "orient": "none", "impactRing": True, "fadeOut": True},
        ],
    },
    # --- gemini_generated_image_6qp1tr6qp1tr6qp1_1 ---
    {
        "id": "protection_from_energy",
        "name": "Protection from Energy",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_1/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 10.0,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Multi-elemental prism shield absorbing acid, cold, fire, and lightning.",
    },
    {
        "id": "compulsion",
        "name": "Compulsion",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_1/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.2,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e879f9",
        "note": "Commanding harmonic wave scattering enemy formations.",
    },
    {
        "id": "summon_undead",
        "name": "Summon Undead",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_1/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.4,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#a855f7",
        "note": "Grave-mist summons calling a spectral undead spirit into battle.",
    },
    {
        "id": "watery_sphere",
        "name": "Watery Sphere",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_1/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.6,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Churning sphere of pressurized water engulfing & restraining foes.",
    },
    # --- gemini_generated_image_6qp1tr6qp1tr6qp1_2 ---
    {
        "id": "detect_thoughts",
        "name": "Detect Thoughts",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_2/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.2,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#c084fc",
        "note": "Telepathic ripples revealing enemy tactics to an ally.",
    },
    {
        "id": "blink",
        "name": "Blink",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_2/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 9.8,
        "defaultFps": 15,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#a5f3fc",
        "note": "Flickering ethereal phase-shift dodging incoming strikes.",
    },
    {
        "id": "calm_emotions",
        "name": "Calm Emotions",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_2/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.2,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#93c5fd",
        "note": "Serene sapphire ripple purging panic and fortifying resolve.",
    },
    {
        "id": "control_water",
        "name": "Control Water",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_2/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#0ea5e9",
        "note": "Surging whirlpool crest battering foes to the ground.",
    },
    # --- gemini_generated_image_6qp1tr6qp1tr6qp1_3 ---
    {
        "id": "gaseous_form",
        "name": "Gaseous Form",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_3/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#cbd5e1",
        "note": "Drifting silver-grey vapor dispersing physical harm.",
    },
    {
        "id": "phantom_steed",
        "name": "Phantom Steed",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_3/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.6,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "flipTowardsTarget": True,
        "tintColor": "#a5f3fc",
        "note": "Quasi-real spectral charger accelerating an ally across combat.",
    },
    {
        "id": "tidal_wave",
        "name": "Tidal Wave",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_3/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.2,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Crashing ocean wall slamming into enemy ranks and knocking them prone.",
    },
    {
        "id": "caustic_brew",
        "name": "Tasha's Caustic Brew",
        "sourceFolder": "gemini_generated_image_6qp1tr6qp1tr6qp1_3/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_ground_flat",
        "worldScale": 11.6,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": True,
        "tintColor": "#84cc16",
        "note": "Bubbling neon-green acid torrent pooling beneath enemies.",
    },
    # --- gemini_generated_image_4qk0124qk0124qk0 ---
    {
        "id": "tiny_hut",
        "name": "Leomund's Tiny Hut",
        "sourceFolder": "gemini_generated_image_4qk0124qk0124qk0/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.8,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#60a5fa",
        "note": "Translucent sapphire hemisphere of force shielding the party.",
    },
    {
        "id": "rope_trick",
        "name": "Rope Trick",
        "sourceFolder": "gemini_generated_image_4qk0124qk0124qk0/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#818cf8",
        "note": "Extradimensional sanctuary rift granting brief evasive cover.",
    },
    {
        "id": "moonbeam",
        "name": "Moonbeam",
        "sourceFolder": "gemini_generated_image_4qk0124qk0124qk0/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.4,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#bae6fd",
        "note": "Silvery column of lunar radiance searing enemies within.",
    },
    {
        "id": "augury",
        "name": "Augury",
        "sourceFolder": "gemini_generated_image_4qk0124qk0124qk0/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.2,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Cast bones and golden omen glow guiding allied fortune.",
    },
    # --- gemini_generated_image_4qk0124qk0124qk0_1 ---
    {
        "id": "crusaders_mantle",
        "name": "Crusader's Mantle",
        "sourceFolder": "gemini_generated_image_4qk0124qk0124qk0_1/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.6,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Blazing war-banner aura inspiring allied champions in battle.",
    },
    {
        "id": "locate_creature",
        "name": "Locate Creature",
        "sourceFolder": "gemini_generated_image_4qk0124qk0124qk0_1/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.4,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Emerald compass pulse locking onto quarry across the arena.",
    },
    {
        "id": "entangling_grove",
        "name": "Grasping Bramble Grove",
        "sourceFolder": "gemini_generated_image_4qk0124qk0124qk0_1/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#22c55e",
        "note": "Coiling thicket of enchanted vines ensnaring enemy ranks.",
    },
    # --- gemini_generated_image_5014ps5014ps5014 ---
    {
        "id": "beacon_of_hope",
        "name": "Beacon of Hope",
        "sourceFolder": "gemini_generated_image_5014ps5014ps5014/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.6,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Radiant golden beacon bolstering saves and vitality across the party.",
    },
    {
        "id": "elemental_weapon",
        "name": "Elemental Weapon",
        "sourceFolder": "gemini_generated_image_5014ps5014ps5014/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#fb923c",
        "note": "Furious elemental edge wreathing an ally's strikes.",
    },
    {
        "id": "aura_of_purity",
        "name": "Aura of Purity",
        "sourceFolder": "gemini_generated_image_5014ps5014ps5014/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.6,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e0f2fe",
        "note": "Purifying alabaster ring shielding allies from poison & fear.",
    },
    {
        "id": "hallucinatory_terrain",
        "name": "Hallucinatory Terrain",
        "sourceFolder": "gemini_generated_image_5014ps5014ps5014/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.8,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#a855f7",
        "note": "Mirage shimmer distorting ground hazards to misdirect foes.",
    },
    # --- gemini_generated_image_clota3clota3clot (L5 batch 1) ---
    {
        "id": "cone_of_cold",
        "name": "Cone of Cold",
        "sourceFolder": "gemini_generated_image_clota3clota3clot/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 11.8,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#7dd3fc",
        "note": "Phased blizzard gale: frost focus (f0-f1) -> sweeping glacial cone (f2-f4) -> crystalline freeze (f5-f7).",
        "phases": [
            {"frames": [0, 1], "fps": 12, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.56, "scaleEnd": 0.68, "orient": "none"},
            {"frames": [2, 3, 4], "fps": 14, "duration": 0.28, "tStart": 0.14, "tEnd": 0.88, "arcHeight": 0.3, "scaleStart": 0.88, "scaleEnd": 1.06, "orient": "flip_x"},
            {"frames": [5, 6, 7], "fps": 12, "duration": 0.36, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 1.02, "scaleEnd": 1.2, "orient": "none", "groundAnchor": True, "impactRing": True, "fadeOut": True},
        ],
    },
    {
        "id": "flame_strike",
        "name": "Flame Strike",
        "sourceFolder": "gemini_generated_image_clota3clota3clot/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.4,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fb923c",
        "note": "Towering sky-to-earth column of holy radiant fire.",
    },
    {
        "id": "wall_of_force",
        "name": "Wall of Force",
        "sourceFolder": "gemini_generated_image_clota3clota3clot/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#a5f3fc",
        "note": "Impenetrable prismatic pane pinning foes inside force shockwaves.",
    },
    {
        "id": "wall_of_stone",
        "name": "Wall of Stone",
        "sourceFolder": "gemini_generated_image_clota3clota3clot/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.0,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#a8a29e",
        "note": "Jagged monolith ramparts erupting from the earth.",
    },
    # --- gemini_generated_image_clota3clota3clot_1 ---
    {
        "id": "hold_monster",
        "name": "Hold Monster",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_1/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 10.6,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e879f9",
        "note": "Heavy arcane chains paralyzing even towering monsters.",
    },
    {
        "id": "dominate_person",
        "name": "Dominate Person",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_1/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#a855f7",
        "note": "Hypnotic violet mind-strings seizing control of the target.",
    },
    {
        "id": "synaptic_static",
        "name": "Synaptic Static",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_1/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 12.0,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e879f9",
        "note": "Detonation of magenta psychic lightning scrambling foes' minds.",
    },
    {
        "id": "wrath_of_nature",
        "name": "Wrath of Nature",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_1/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 12.0,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#22c55e",
        "note": "Gale-driven razor leaves, roots, and stone striking enemies.",
    },
    # --- gemini_generated_image_clota3clota3clot_2 ---
    {
        "id": "mass_cure_wounds",
        "name": "Mass Cure Wounds",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_2/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 12.0,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Sweeping emerald-and-gold wave mending the whole party.",
    },
    {
        "id": "greater_restoration",
        "name": "Greater Restoration",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_2/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 10.4,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Radiant golden burst shattering curses and restoring full vigor.",
    },
    {
        "id": "raise_dead",
        "name": "Raise Dead",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_2/row_02",
        "bandSplit": "top",
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 11.2,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Celestial diamond pillar calling a fallen hero's spirit home.",
    },
    {
        "id": "dawn",
        "name": "Dawn",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_2/row_02",
        "bandSplit": "bottom",
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.2,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Blinding cylinder of morning sunlight scorching undead & foes.",
    },
    # --- gemini_generated_image_clota3clota3clot_3 ---
    {
        "id": "scrying",
        "name": "Scrying",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_3/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Crystalline scrying orb exposing enemy weaknesses.",
    },
    {
        "id": "legend_lore",
        "name": "Legend Lore",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_3/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.4,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Ancient golden tome runes empowering party heroes with myth.",
    },
    {
        "id": "hallow",
        "name": "Hallow",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_3/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.2,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Consecrated cathedral sigil searing profane foes with radiance.",
    },
    {
        "id": "telekinesis",
        "name": "Telekinesis",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_3/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 10.2,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#818cf8",
        "note": "Invisible telekinetic grip hurling and restraining enemies.",
    },
    # --- gemini_generated_image_clota3clota3clot_4 ---
    {
        "id": "destructive_wave",
        "name": "Destructive Wave",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_4/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.4,
        "defaultFps": 15,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Quaking shockwave of radiant thunder slamming surrounding enemies.",
    },
    {
        "id": "teleportation_circle",
        "name": "Teleportation Circle",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_4/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.4,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#818cf8",
        "note": "Inscribed cerulean sigil blinking the caster to tactical safety.",
    },
    {
        "id": "tree_stride",
        "name": "Tree Stride",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_4/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.4,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#22c55e",
        "note": "Emerald living bark doorway catapulting an ally across the arena.",
    },
    {
        "id": "swift_quiver",
        "name": "Swift Quiver",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_4/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 9.8,
        "defaultFps": 15,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Phased endless quiver: quiver glow (f0-f1) -> rapid arrow streak (f2-f4) -> burst impact (f5-f6).",
        "phases": [
            {"frames": [0, 1], "fps": 13, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.56, "scaleEnd": 0.68, "orient": "none"},
            {"frames": [2, 3, 4], "fps": 15, "speed": 48, "minDuration": 0.22, "maxDuration": 0.44, "tStart": 0.08, "tEnd": 1.0, "arcHeight": 0.45, "scaleStart": 0.82, "scaleEnd": 0.94, "orient": "aim"},
            {"frames": [5, 6], "fps": 13, "duration": 0.26, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 0.98, "scaleEnd": 1.15, "orient": "none", "impactRing": True, "fadeOut": True},
        ],
    },
    # --- gemini_generated_image_clota3clota3clot_5 ---
    {
        "id": "cloudkill",
        "name": "Cloudkill",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_5/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.2,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#84cc16",
        "note": "Creeping yellow-green wall of lethal alchemical poison fog.",
    },
    {
        "id": "insect_plague",
        "name": "Insect Plague",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_5/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.2,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#f59e0b",
        "note": "Roiling swarm of biting spectral locusts shredding enemy lines.",
    },
    {
        "id": "contagion",
        "name": "Contagion",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_5/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#84cc16",
        "note": "Pestilent green-violet blight miasma infecting a target.",
    },
    {
        "id": "circle_of_power",
        "name": "Circle of Power",
        "sourceFolder": "gemini_generated_image_clota3clota3clot_5/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Abjuration aura wreathing allies in spell-deflecting ward runes.",
    },
    # --- gemini_generated_image_ks2t3nks2t3nks2t (L6 batch 1) ---
    {
        "id": "disintegrate",
        "name": "Disintegrate",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 10.2,
        "defaultFps": 15,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Phased green ray: arcane charge (f0) -> thin emerald lance (f1-f3) -> dust implosion (f4-f6).",
        "phases": [
            {"frames": [0], "duration": 0.1, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.52, "scaleEnd": 0.64, "orient": "none"},
            {"frames": [1, 2, 3], "fps": 15, "duration": 0.3, "tStart": 0.0, "tEnd": 1.0, "orient": "beam"},
            {"frames": [4, 5, 6], "fps": 13, "duration": 0.34, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 1.02, "scaleEnd": 1.2, "orient": "none", "impactRing": True, "fadeOut": True},
        ],
    },
    {
        "id": "chain_lightning",
        "name": "Chain Lightning",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t/row_02",
        "bandSplit": "top",
        "webpQuality": 88,
        "placement": "beam_span",
        "worldScale": 8.6,
        "defaultFps": 16,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Forking storm-blue arcs leaping between multiple targets.",
    },
    {
        "id": "sunbeam",
        "name": "Sunbeam",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t/row_02",
        "bandSplit": "bottom",
        "webpQuality": 88,
        "placement": "phased",
        "worldScale": 10.6,
        "defaultFps": 15,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Phased solar lance: corona gather (f0) -> blinding beam span (f1-f4) -> radiant flare (f5-f6).",
        "phases": [
            {"frames": [0], "duration": 0.1, "tStart": 0.0, "tEnd": 0.0, "scaleStart": 0.54, "scaleEnd": 0.66, "orient": "none"},
            {"frames": [1, 2, 3, 4], "fps": 14, "duration": 0.36, "tStart": 0.0, "tEnd": 1.0, "orient": "beam"},
            {"frames": [5, 6], "fps": 12, "duration": 0.3, "tStart": 1.0, "tEnd": 1.0, "scaleStart": 1.04, "scaleEnd": 1.22, "orient": "none", "impactRing": True, "fadeOut": True},
        ],
    },
    {
        "id": "circle_of_death",
        "name": "Circle of Death",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 12.6,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#9333ea",
        "note": "Massive expanding sphere of life-snuffing negative energy.",
    },
    # --- gemini_generated_image_ks2t3nks2t3nks2t_1 ---
    {
        "id": "globe_of_invulnerability",
        "name": "Globe of Invulnerability",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_1/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.2,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Immense prismatic barrier dome nullifying enemy spellcraft.",
    },
    {
        "id": "blade_barrier",
        "name": "Blade Barrier",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_1/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 12.2,
        "defaultFps": 15,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e2e8f0",
        "note": "Cyclone of whirling razor-sharp magical force blades.",
    },
    {
        "id": "wall_of_ice",
        "name": "Wall of Ice",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_1/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.2,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#7dd3fc",
        "note": "Jagged crystalline glacier wall shattering in frigid shards.",
    },
    {
        "id": "bones_of_the_earth",
        "name": "Bones of the Earth",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_1/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.2,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#d97706",
        "note": "Colossal jagged stone pillars erupting beneath enemy formations.",
    },
    # --- gemini_generated_image_ks2t3nks2t3nks2t_2 ---
    {
        "id": "heal",
        "name": "Heal",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_2/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 11.4,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Torrential pillar of pure positive energy restoring 70 HP.",
    },
    {
        "id": "heroes_feast",
        "name": "Heroes' Feast",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_2/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.0,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#facc15",
        "note": "Ambrosial golden aura curing the party and raising vitality.",
    },
    {
        "id": "word_of_recall",
        "name": "Word of Recall",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_2/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.4,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Sacred sanctuary beacon restoring & cleansing an injured hero.",
    },
    {
        "id": "true_seeing",
        "name": "True Seeing",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_2/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 9.8,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Luminous truesight sigil piercing illusions and guiding blows.",
    },
    # --- gemini_generated_image_ks2t3nks2t3nks2t_3 ---
    {
        "id": "mass_suggestion",
        "name": "Mass Suggestion",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_3/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.8,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e879f9",
        "note": "Imperial psychic resonance commanding enemy minds to halt.",
    },
    {
        "id": "eyebite",
        "name": "Eyebite",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_3/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 10.2,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#a855f7",
        "note": "Baleful black-and-violet glare infusing dread and rot.",
    },
    {
        "id": "irresistible_dance",
        "name": "Otto's Irresistible Dance",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_3/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 10.2,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#f472b6",
        "note": "Prismatic musical notes locking the enemy in a frantic jig.",
    },
    {
        "id": "mental_prison",
        "name": "Mental Prison",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_3/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 10.6,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#a855f7",
        "note": "Crystalline illusory cage shredding the trapped enemy's psyche.",
    },
    # --- gemini_generated_image_ks2t3nks2t3nks2t_4 ---
    {
        "id": "contingency",
        "name": "Contingency",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_4/row_00",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 10.2,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Triggered arcane clockwork ward snapping to an ally's defense.",
    },
    {
        "id": "primordial_ward",
        "name": "Primordial Ward",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_4/row_01",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 10.4,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Prismatic elemental carapace shielding against fury and flame.",
    },
    {
        "id": "transport_via_plants",
        "name": "Transport via Plants",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_4/row_02",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "target_grounded",
        "worldScale": 10.8,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#22c55e",
        "note": "Verdant living archway blinking the druid across combat.",
    },
    {
        "id": "wind_walk",
        "name": "Wind Walk",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_4/row_03",
        "autoSplitWide": True,
        "webpQuality": 88,
        "placement": "aoe_center",
        "worldScale": 11.6,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#bae6fd",
        "note": "Cloud-veil updraft whisking the party cleanly past threats.",
    },
    # --- gemini_generated_image_ks2t3nks2t3nks2t_5 (first frame top text strip) ---
    {
        "id": "create_undead",
        "name": "Create Undead",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_5/row_00",
        "autoSplitWide": True,
        "cropFirstFrameTopPx": 60,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.2,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#9333ea",
        "note": "Midnight necromantic pit calling forth a ravenous ghoul.",
    },
    {
        "id": "harm",
        "name": "Harm",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_5/row_01",
        "autoSplitWide": True,
        "cropFirstFrameTopPx": 60,
        "webpQuality": 88,
        "placement": "target_center",
        "worldScale": 10.6,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#a855f7",
        "note": "Virulent necrotic plague torrent ravaging an enemy.",
    },
    {
        "id": "forbiddance",
        "name": "Forbiddance",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_5/row_02",
        "autoSplitWide": True,
        "cropFirstFrameTopPx": 60,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 12.2,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fde047",
        "note": "Blinding astral ward grid scorching enemies across the arena.",
    },
    {
        "id": "conjure_fey",
        "name": "Conjure Fey",
        "sourceFolder": "gemini_generated_image_ks2t3nks2t3nks2t_5/row_03",
        "autoSplitWide": True,
        "cropFirstFrameTopPx": 60,
        "webpQuality": 88,
        "placement": "aoe_grounded",
        "worldScale": 11.2,
        "defaultFps": 13,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#e879f9",
        "note": "Twilight Summer/Unseelie ring summoning an archfey champion.",
    },
    # === 8 NEW ACT 1 BOSS SPELL VFX STRIPS (Mummy Lord & Stone Dragon) ===
    {
        "id": "mummy_scarab_swarm",
        "name": "Scarab Swarm",
        "sourceImage": "mummy/Gemini_Generated_Image_88378e09ddc956da (1).jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "sourceRow": 0,
        "placement": "beam_span",
        "worldScale": 7.6,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "flipTowardsTarget": True,
        "note": "Canopic staff unleashing a swirling sand & scarab torrent.",
    },
    {
        "id": "mummy_khopesh_slash",
        "name": "Cursed Khopesh Slash",
        "sourceImage": "mummy/Gemini_Generated_Image_88378e09ddc956da (1).jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "sourceRow": 1,
        "placement": "target_center",
        "worldScale": 6.4,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#7dd3fc",
        "flipTowardsTarget": True,
        "note": "Rune-etched khopesh crescent arc slicing across the target.",
    },
    {
        "id": "mummy_scarab_orb",
        "name": "Canopic Scarab Orb",
        "sourceImage": "mummy/Gemini_Generated_Image_88378e09ddc956da (1).jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "sourceRow": 2,
        "placement": "projectile_impact",
        "worldScale": 6.0,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#60a5fa",
        "note": "Bandage-bound orb of buzzing tomb scarabs hurtling toward prey.",
    },
    {
        "id": "mummy_tomb_burst",
        "name": "Canopic Tomb Burst",
        "sourceImage": "mummy/Gemini_Generated_Image_88378e09ddc956da (1).jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "sourceRow": 3,
        "placement": "aoe_grounded",
        "worldScale": 9.0,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#38bdf8",
        "note": "Explosive sandstone & scarab shockwave erupting beneath heroes.",
    },
    {
        "id": "stone_dragon_eruption",
        "name": "Quarry Spike Eruption",
        "sourceImage": "stonedragon/Gemini_Generated_Image_b9db7709eca7261e (1).jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "sourceRow": 0,
        "placement": "aoe_grounded",
        "worldScale": 8.6,
        "defaultFps": 12,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#a3b18a",
        "note": "Jagged limestone spikes bursting upward in swirling quarry dust.",
    },
    {
        "id": "stone_dragon_boulder",
        "name": "Crag Boulder Spit",
        "sourceImage": "stonedragon/Gemini_Generated_Image_b9db7709eca7261e (1).jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "sourceRow": 1,
        "flipH": True,
        "placement": "projectile_impact",
        "worldScale": 6.2,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#a8a29e",
        "note": "Spinning quarry boulder wreathed in wind & gravel.",
    },
    {
        "id": "stone_dragon_lance",
        "name": "Petrifying Stone Lance",
        "sourceImage": "stonedragon/Gemini_Generated_Image_b9db7709eca7261e (1).jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "sourceRow": 2,
        "placement": "projectile_impact",
        "worldScale": 6.8,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#cbd5e1",
        "flipTowardsTarget": True,
        "note": "Spiral stone spire lance piercing down toward a target.",
    },
    {
        "id": "stone_dragon_shatter",
        "name": "Monolith Shatter",
        "sourceImage": "stonedragon/Gemini_Generated_Image_b9db7709eca7261e (1).jpeg",
        "gridRows": 4,
        "gridCols": 6,
        "sourceRow": 3,
        "placement": "aoe_center",
        "worldScale": 8.8,
        "defaultFps": 12,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#94a3b8",
        "note": "Radial explosion of shattered quarry rock and petrifying mist.",
    },
]

# Existing spell ids that should reuse another spell's VFX strip at runtime.
# (Resolved in src/render/spellVfxLoader.ts — kept here for documentation.)
SPELL_VFX_ALIASES = {
    "shaman_sacred_flame": "sacred_flame",
    "shaman_bless": "bless",
    "shaman_healing_word": "healing_word",
}


def _alpha_runs(values: list[int], min_len: int) -> list[tuple[int, int]]:
    out: list[tuple[int, int]] = []
    start = None
    for i, v in enumerate(values + [1]):
        if v == 0 and start is None:
            start = i
        elif v != 0 and start is not None:
            if i - start >= min_len:
                out.append((start, i))
            start = None
    return out


def _alpha_profile(im: Image.Image, axis: str) -> list[int]:
    a = im.getchannel("A").point(lambda v: 1 if v > 20 else 0)
    w, h = im.size
    px = a.load()
    if axis == "rows":
        return [sum(px[x, y] for x in range(w)) for y in range(h)]
    return [sum(px[x, y] for y in range(h)) for x in range(w)]


def _min_index(values: list[int], lo: int, hi: int) -> int:
    lo = max(0, lo)
    hi = min(len(values), hi)
    best = lo
    for i in range(lo, hi):
        if values[i] < values[best]:
            best = i
    return best


def split_wide_frame(im: Image.Image) -> list[Image.Image]:
    """Split horizontally fused spell cells (~336px per cell) along alpha valleys."""
    w, h = im.size
    if w <= 460 or w <= h * 1.45:
        return [im]
    k = max(2, round(w / 336.0))
    cols = _alpha_profile(im, "cols")
    cuts = [0]
    cell_w = w / float(k)
    span = max(16, int(cell_w * 0.18))
    for i in range(1, k):
        ideal = int(round(i * cell_w))
        lo = max(cuts[-1] + 24, ideal - span)
        hi = min(w - 24 * (k - i), ideal + span)
        if lo >= hi:
            cx = max(cuts[-1] + 1, min(w - (k - i), ideal))
        else:
            cx = _min_index(cols, lo, hi + 1)
        cuts.append(cx)
    cuts.append(w)

    out: list[Image.Image] = []
    for i in range(k):
        part = im.crop((cuts[i], 0, cuts[i + 1], h))
        bbox = part.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
        if bbox:
            out.append(part.crop(bbox))
    return out if out else [im]


def split_band_frames(files: list[Path], band: str) -> list[tuple[str, Image.Image]]:
    """Split merged source frames that stack two spell rows vertically.

    Some uploaded rows were sliced with two animation rows fused into one frame
    (top band + bottom band), occasionally with consecutive frames fused
    horizontally as well. Returns the requested band's frames in order.
    """
    out: list[tuple[str, Image.Image]] = []
    for f in files:
        im = Image.open(f).convert("RGBA")
        w, h = im.size
        rows = _alpha_profile(im, "rows")
        gaps = [g for g in _alpha_runs(rows, 3) if h * 0.2 < (g[0] + g[1]) / 2 < h * 0.8]
        if gaps:
            g = max(gaps, key=lambda r: r[1] - r[0])
            cut = (g[0] + g[1]) // 2
        else:
            cut = _min_index(rows, int(h * 0.4), int(h * 0.6))
        part = im.crop((0, 0, w, cut)) if band == "top" else im.crop((0, cut, w, h))

        # Horizontal fused frames within the band?
        pw, ph = part.size
        pieces = [part]
        if pw > 460 and pw > ph * 1.45:
            pieces = split_wide_frame(part)
        elif pw > ph * 1.6:
            cols = _alpha_profile(part, "cols")
            cx = _min_index(cols, int(pw * 0.4), int(pw * 0.6))
            pieces = [part.crop((0, 0, cx, ph)), part.crop((cx, 0, pw, ph))]

        for i, p in enumerate(pieces):
            bbox = p.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
            if not bbox:
                continue
            suffix = "" if len(pieces) == 1 else f"_{chr(ord('a') + i)}"
            out.append((f"{f.stem}{suffix}_{band}.png", p.crop(bbox)))
    return out


def compose_frame_groups(
    files: list[Path], groups: list[int | dict]
) -> list[tuple[str, Image.Image]]:
    """Select or horizontally merge raw frames according to explicit frameGroups specs."""
    out: list[tuple[str, Image.Image]] = []
    for entry in groups:
        if isinstance(entry, int):
            f = files[entry]
            out.append((f.name, Image.open(f).convert("RGBA")))
        else:
            indices: list[int] = entry["indices"]
            gap: int = int(entry.get("gap", 0))
            imgs = [Image.open(files[idx]).convert("RGBA") for idx in indices]
            total_w = sum(im.width for im in imgs) + gap * max(0, len(imgs) - 1)
            max_h = max(im.height for im in imgs)
            canvas = Image.new("RGBA", (total_w, max_h), (0, 0, 0, 0))
            x = 0
            for im in imgs:
                dy = (max_h - im.height) // 2
                canvas.paste(im, (x, dy), im)
                x += im.width + gap
            out.append((f"merged_{'_'.join(map(str, indices))}.png", canvas))
    return out


def clean_spell_frame(im: Image.Image) -> Image.Image:
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a <= 12:
                px[x, y] = (0, 0, 0, 0)
                continue
            mx = max(r, g, b)
            if a < 235 and mx < 80:
                if mx <= 28:
                    px[x, y] = (0, 0, 0, 0)
                else:
                    t = (mx - 28) / 52.0
                    na = max(0, min(255, int(round(a * t))))
                    nr = min(255, int(round(r * 1.45)))
                    ng = min(255, int(round(g * 1.45)))
                    nb = min(255, int(round(b * 1.45)))
                    px[x, y] = (nr, ng, nb, na)
    return rgba


_GRAY_VFX_CACHE: dict[str, tuple[list[list[Image.Image]], tuple[int, int, int]]] = {}


def _is_vfx_bg_gray(r: int, g: int, b: int, bg: tuple[int, int, int]) -> bool:
    return (
        max(abs(r - bg[0]), abs(g - bg[1]), abs(b - bg[2])) <= 15
        and (max(r, g, b) - min(r, g, b)) <= 10
    )


def _remove_gray_vfx_bg(crop_rgb: Image.Image, bg: tuple[int, int, int]) -> Image.Image:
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
            if not bg_mask[idx] and _is_vfx_bg_gray(*px[x, y], bg):
                bg_mask[idx] = 1
                q.append((x, y))
    for y in range(ph):
        for x in (0, pw - 1):
            idx = y * pw + x
            if not bg_mask[idx] and _is_vfx_bg_gray(*px[x, y], bg):
                bg_mask[idx] = 1
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < pw and 0 <= ny < ph:
                nidx = ny * pw + nx
                if not bg_mask[nidx] and _is_vfx_bg_gray(*px[nx, ny], bg):
                    bg_mask[nidx] = 1
                    q.append((nx, ny))

    out = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    opx = out.load()
    for y in range(ph):
        ro = y * pw
        for x in range(pw):
            if bg_mask[ro + x]:
                continue
            r, g, b = px[x, y]
            diff = max(abs(r - bg[0]), abs(g - bg[1]), abs(b - bg[2]))
            chroma = max(r, g, b) - min(r, g, b)
            if diff <= 14 and chroma <= 10:
                continue
            if diff <= 36 and chroma <= 18:
                strength = max((diff - 10.0) / 26.0, (chroma - 6.0) / 14.0)
                alpha_f = max(0.0, min(1.0, strength))
                if alpha_f <= 0.08:
                    continue
                nr = max(0, min(255, round((r - bg[0] * (1.0 - alpha_f)) / alpha_f)))
                ng = max(0, min(255, round((g - bg[1] * (1.0 - alpha_f)) / alpha_f)))
                nb = max(0, min(255, round((b - bg[2] * (1.0 - alpha_f)) / alpha_f)))
                opx[x, y] = (nr, ng, nb, round(alpha_f * 255))
            else:
                opx[x, y] = (r, g, b, 255)

    unpadded = out.crop((4, 4, pw - 4, ph - 4))
    bb = unpadded.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox()
    return unpadded.crop(bb) if bb else unpadded


def _extract_gray_vfx_grid(src_path: Path, grid_rows: int, grid_cols: int) -> list[list[Image.Image]]:
    key = f"{src_path}:{grid_rows}x{grid_cols}"
    if key in _GRAY_VFX_CACHE:
        return _GRAY_VFX_CACHE[key][0]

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
            if not _is_vfx_bg_gray(*px[x, y], bg):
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
                if not _is_vfx_bg_gray(*px[x, y], bg):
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
            row_cells.append(_remove_gray_vfx_bg(crop, bg))
        grid.append(row_cells)

    _GRAY_VFX_CACHE[key] = (grid, bg)
    return grid


def build_grid_spell_strip(spec: dict) -> dict:
    src_path = resolve_raw_path(spec["sourceImage"])
    assert src_path.exists(), f"Missing spell sheet image: {src_path}"
    grid = _extract_gray_vfx_grid(src_path, int(spec["gridRows"]), int(spec["gridCols"]))
    frames = list(grid[int(spec["sourceRow"])])
    if spec.get("flipH"):
        frames = [f.transpose(Image.Transpose.FLIP_LEFT_RIGHT) for f in frames]

    max_w = max(f.size[0] for f in frames)
    max_h = max(f.size[1] for f in frames)
    scale = min(1.0, float(MAX_ART_DIM) / float(max(max_w, max_h, 1)))
    scaled_frames: list[Image.Image] = []
    for f in frames:
        if scale < 0.999:
            sw = max(1, round(f.size[0] * scale))
            sh = max(1, round(f.size[1] * scale))
            scaled_frames.append(f.resize((sw, sh), Image.Resampling.LANCZOS))
        else:
            scaled_frames.append(f)

    n = len(scaled_frames)
    strip = Image.new("RGBA", (CELL_SIZE * n, CELL_SIZE), (0, 0, 0, 0))
    for i, frame in enumerate(scaled_frames):
        fw, fh = frame.size
        dx = i * CELL_SIZE + (CELL_SIZE - fw) // 2
        dy = max(4, 244 - fh) if spec["groundAnchor"] else (CELL_SIZE - fh) // 2
        strip.paste(frame, (dx, dy), frame)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_name = f"{spec['id']}.webp"
    out_path = OUT_DIR / out_name
    strip.save(out_path, format="WEBP", quality=int(spec.get("webpQuality", 92)), method=4)
    size_kb = out_path.stat().st_size / 1024.0
    print(
        f"Packed {spec['id']:24s} <- {spec['sourceImage']:42s} | "
        f"frames={n:2d}/{n:2d} scale={scale:.2f} ({size_kb:5.1f} KB)"
    )

    entry = {
        "id": spec["id"],
        "name": spec["name"],
        "sourceFolder": f"{spec['sourceImage']}#row_{int(spec['sourceRow']):02d}",
        "imageUrl": f"./assets/sprites/spells/{out_name}",
        "frameCount": n,
        "totalRawFrames": n,
        "cellWidth": CELL_SIZE,
        "cellHeight": CELL_SIZE,
        "defaultFps": spec["defaultFps"],
        "placement": spec["placement"],
        "worldScale": spec["worldScale"],
        "groundAnchor": spec["groundAnchor"],
        "flatOnGround": spec["flatOnGround"],
        "tintColor": spec["tintColor"],
        "note": spec["note"],
    }
    if spec.get("flipTowardsTarget"):
        entry["flipTowardsTarget"] = True
    if spec.get("phases"):
        entry["phases"] = spec["phases"]
    return entry


def build_spell_strip(spec: dict) -> dict:
    if "sourceImage" in spec:
        return build_grid_spell_strip(spec)
    folder = resolve_raw_path(spec["sourceFolder"])
    assert folder.exists(), f"Missing spell folder: {folder}"
    all_files = sorted(folder.glob("frame_*.png"))
    assert all_files, f"No frame PNGs found in {folder}"

    raw_frames: list[tuple[str, Image.Image, int]] = []
    if spec.get("frameGroups"):
        sources = compose_frame_groups(all_files, spec["frameGroups"])
        for name, im in sources:
            nz = sum(im.getchannel("A").histogram()[21:])
            raw_frames.append((name, im, nz))
        kept = raw_frames
    else:
        if spec.get("bandSplit"):
            sources = split_band_frames(all_files, spec["bandSplit"])
        else:
            sources = [(f.name, Image.open(f).convert("RGBA")) for f in all_files]
            crop_top = int(spec.get("cropFirstFrameTopPx", 0))
            if crop_top > 0 and sources:
                n0, im0 = sources[0]
                if im0.height > crop_top + 10:
                    cropped = im0.crop((0, crop_top, im0.width, im0.height))
                    bbox0 = cropped.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
                    if bbox0:
                        cropped = cropped.crop(bbox0)
                    sources[0] = (n0, cropped)
            if spec.get("autoSplitWide"):
                expanded: list[tuple[str, Image.Image]] = []
                for name, im in sources:
                    parts = split_wide_frame(im)
                    if len(parts) == 1:
                        expanded.append((name, parts[0]))
                    else:
                        stem = Path(name).stem
                        for idx, part in enumerate(parts):
                            expanded.append((f"{stem}_{chr(ord('a') + idx)}.png", part))
                sources = expanded

        for name, im in sources:
            nz = sum(im.getchannel("A").histogram()[21:])
            raw_frames.append((name, im, nz))

        peak_nz = max(x[2] for x in raw_frames)
        min_dim = int(spec.get("minDim", 48))
        kept = [
            (name, im, nz)
            for name, im, nz in raw_frames
            if nz >= max(600, int(peak_nz * 0.03)) and min(im.size) >= min_dim
        ]
        if not kept:
            kept = [max(raw_frames, key=lambda x: x[2])]

    cleaned_frames = [clean_spell_frame(im) for _, im, _ in kept]
    max_w = max(f.size[0] for f in cleaned_frames)
    max_h = max(f.size[1] for f in cleaned_frames)
    scale = min(1.0, float(MAX_ART_DIM) / float(max(max_w, max_h, 1)))

    scaled_frames: list[Image.Image] = []
    for f in cleaned_frames:
        if scale < 0.999:
            sw = max(1, round(f.size[0] * scale))
            sh = max(1, round(f.size[1] * scale))
            scaled_frames.append(f.resize((sw, sh), Image.Resampling.LANCZOS))
        else:
            scaled_frames.append(f)

    n = len(scaled_frames)
    for ph in spec.get("phases") or []:
        for fi in ph["frames"]:
            assert 0 <= fi < n, f"Phase frame {fi} out of range (0..{n - 1}) for {spec['id']}"

    strip = Image.new("RGBA", (CELL_SIZE * n, CELL_SIZE), (0, 0, 0, 0))

    for i, frame in enumerate(scaled_frames):
        fw, fh = frame.size
        dx = i * CELL_SIZE + (CELL_SIZE - fw) // 2
        if spec["groundAnchor"]:
            dy = max(4, 244 - fh)
        else:
            dy = (CELL_SIZE - fh) // 2
        strip.paste(frame, (dx, dy), frame)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_name = f"{spec['id']}.webp"
    out_path = OUT_DIR / out_name
    quality = int(spec.get("webpQuality", 92))
    strip.save(out_path, format="WEBP", quality=quality, method=4)
    size_kb = out_path.stat().st_size / 1024.0
    print(
        f"Packed {spec['id']:24s} <- {spec['sourceFolder']:42s} | "
        f"frames={n:2d}/{len(all_files):2d} scale={scale:.2f} ({size_kb:5.1f} KB)"
    )

    entry = {
        "id": spec["id"],
        "name": spec["name"],
        "sourceFolder": spec["sourceFolder"],
        "imageUrl": f"./assets/sprites/spells/{out_name}",
        "frameCount": n,
        "totalRawFrames": len(all_files),
        "cellWidth": CELL_SIZE,
        "cellHeight": CELL_SIZE,
        "defaultFps": spec["defaultFps"],
        "placement": spec["placement"],
        "worldScale": spec["worldScale"],
        "groundAnchor": spec["groundAnchor"],
        "flatOnGround": spec["flatOnGround"],
        "tintColor": spec["tintColor"],
        "note": spec["note"],
    }
    if spec.get("flipTowardsTarget"):
        entry["flipTowardsTarget"] = True
    if spec.get("phases"):
        entry["phases"] = spec["phases"]
    return entry


def main() -> None:
    spells = [build_spell_strip(s) for s in SPELL_VFX_SPECS]
    manifest = {
        "version": 1,
        "cellWidth": CELL_SIZE,
        "cellHeight": CELL_SIZE,
        "spells": spells,
    }
    manifest_path = OUT_DIR / "spell_vfx.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    total_mb = sum(p.stat().st_size for p in OUT_DIR.iterdir() if p.is_file()) / (1024.0 * 1024.0)
    print(f"Wrote spell manifest: {manifest_path.relative_to(ROOT)} ({len(spells)} spells, {total_mb:.2f} MB total)")


if __name__ == "__main__":
    main()
