#!/usr/bin/env python3
"""Pack all 32 uploaded Level 1 spell animation rows into clean horizontal WebP strips.

Reads raw frames from gemini_generated_image_* directories (leaving all source files untouched),
filters tiny stray edge fragments, cleans dark premultiplied halos while preserving crisp
pixel art, scales uniformly to fit 256x256 cells, and writes to
public/assets/sprites/spells/:
  - <spell_id>.webp (256 * frameCount x 256 horizontal strip)
  - spell_vfx.json (manifest v1 describing all 32 spell animations & 3D placement hints)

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
        "placement": "projectile_impact",
        "worldScale": 8.0,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e879f9",
        "note": "Prismatic elemental sphere & impact detonation.",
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
        "placement": "beam_span",
        "worldScale": 6.5,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#84cc16",
        "note": "Venomous acid-green toxic ray & splash.",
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
        "tintColor": "#9333ea",
        "note": "Dark-violet necrotic claw slash burst.",
    },
    {
        "id": "burning_hands",
        "name": "Burning Hands",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a_1/row_01",
        "placement": "beam_span",
        "worldScale": 8.5,
        "defaultFps": 14,
        "groundAnchor": True,
        "flatOnGround": False,
        "tintColor": "#fb923c",
        "note": "Sweeping cone of orange-gold flame.",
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
        "placement": "target_center",
        "worldScale": 7.5,
        "defaultFps": 13,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#e11d48",
        "note": "Crimson arcane Eye of Hex & dark wisps.",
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
        "placement": "aoe_grounded",
        "worldScale": 11.0,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#4ade80",
        "note": "Falling volley of green-tipped thorn darts.",
    },
    {
        "id": "thunderwave",
        "name": "Thunderwave",
        "sourceFolder": "gemini_generated_image_og3apuog3apuog3a/row_02",
        "placement": "beam_span",
        "worldScale": 9.5,
        "defaultFps": 14,
        "groundAnchor": False,
        "flatOnGround": False,
        "tintColor": "#7dd3fc",
        "note": "Concussive cyan-white sonic blast wave.",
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
]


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
    for f in all_files:
        im = Image.open(f).convert("RGBA")
        nz = sum(im.getchannel("A").histogram()[21:])
        raw_frames.append((f.name, im, nz))

    peak_nz = max(x[2] for x in raw_frames)
    kept = [
        (name, im, nz)
        for name, im, nz in raw_frames
        if nz >= max(600, int(peak_nz * 0.03)) and min(im.size) >= 48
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

    return {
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
