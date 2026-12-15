#!/usr/bin/env python3
"""Pack all 38 Level 1 spell animation rows + 12 cantrip rows (50 total) into clean horizontal WebP strips.

Reads raw frames from gemini_generated_image_* directories (leaving all source files untouched),
filters tiny stray edge fragments, cleans dark premultiplied halos while preserving crisp
pixel art, scales uniformly to fit 256x256 cells, and writes to
public/assets/sprites/spells/:
  - <spell_id>.webp (256 * frameCount x 256 horizontal strip)
  - spell_vfx.json (manifest v1 describing all 50 spell animations & 3D placement hints)

Pure Python 3 + Pillow (no numpy dependency).
"""

from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "sprites" / "spells"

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


def split_band_frames(files: list[Path], band: str) -> list[tuple[str, Image.Image]]:
    """Split merged source frames that stack two spell rows vertically.

    Some uploaded rows were sliced with two animation rows fused into one frame
    (top band + bottom band), occasionally with two consecutive frames fused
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

        # Two frames fused side-by-side (frame much wider than tall)?
        pw, ph = part.size
        pieces = [part]
        if pw > ph * 1.6:
            cols = _alpha_profile(part, "cols")
            cx = _min_index(cols, int(pw * 0.4), int(pw * 0.6))
            pieces = [part.crop((0, 0, cx, ph)), part.crop((cx, 0, pw, ph))]

        for i, p in enumerate(pieces):
            bbox = p.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
            if not bbox:
                continue
            suffix = "" if len(pieces) == 1 else f"_{'ab'[i]}"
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


def build_spell_strip(spec: dict) -> dict:
    folder = ROOT / spec["sourceFolder"]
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
    strip.save(out_path, format="WEBP", quality=92, method=4)
    size_kb = out_path.stat().st_size / 1024.0
    print(
        f"Packed {spec['id']:17s} <- {spec['sourceFolder']:42s} | "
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
