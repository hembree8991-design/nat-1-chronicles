import { alignmentLabel } from '../data/alignments.ts';
import { ENEMY_TRAIT_META } from '../data/enemies.ts';
import { TRAITS } from '../data/traits.ts';
import { predictInitialTarget, previewActionOdds } from '../sim/ai.ts';
import { hasHeroSpriteSheet } from '../render/spriteSheetLoader.ts';
import type { CombatEngine } from '../sim/combatEngine.ts';
import { effectiveAc, mod } from '../sim/rules5e.ts';
import type { Unit } from '../sim/types.ts';
import { escapeHtml, getHeroPortraitUrl } from './heroIdentity.ts';

function statHtml(label: string, val: number): string {
  const cls = val >= 16 ? 'stat-high' : val <= 8 ? 'stat-low' : '';
  return `<span class="${cls}">${label}:${val}</span>`;
}

export class DossierUI {
  private readonly el: HTMLElement;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'dossier-card parchment';
    parent.appendChild(this.el);
  }

  public show(
    unit: Unit | null,
    engine: CombatEngine | null,
    clientX: number,
    clientY: number,
  ): void {
    if (!unit || !engine) {
      this.el.classList.remove('visible');
      return;
    }

    const trait = TRAITS[unit.trait];
    const s = unit.stats;
    const statsLine = [
      statHtml('STR', s.str),
      statHtml('DEX', s.dex),
      statHtml('CON', s.con),
      statHtml('INT', s.int),
      statHtml('WIS', s.wis),
      statHtml('CHA', s.cha),
    ].join(' ');

    const portraitUrl = getHeroPortraitUrl(unit.visualKind);
    let extraHtml = '';
    if (unit.team === 'hero') {
      const odds = previewActionOdds(unit, engine.units, engine.summons);
      const percBonus =
        mod(unit.stats.wis) +
        (unit.skills?.includes('perception') ? unit.prof : 0) +
        (unit.expertise?.includes('perception') ? unit.prof : 0);
      const passivePerc = 10 + percBonus;
      const spottedNames = (unit.recognizedEnemyIds ?? [])
        .map((id) => engine.units.find((u) => u.id === id))
        .filter((e): e is Unit => Boolean(e))
        .map((e) => {
          const w = [
            ...(e.vulnerabilities ?? []),
            ...(e.brandedWeakness ? [e.brandedWeakness] : []),
          ];
          return w.length > 0 ? `${e.name} (${w.map((x) => x.toUpperCase()).join('/')})` : e.name;
        });

      const actionRows = odds.action
        .slice(0, 4)
        .map(
          (o) => `
          <div class="odds-row">
            <span style="min-width:95px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${o.abilityName}</span>
            <div class="odds-bar-track"><div class="odds-bar-fill" style="width:${o.pct}%"></div></div>
            <span style="min-width:28px; text-align:right; font-weight:700;">${o.pct}%</span>
          </div>`,
        )
        .join('');
      const bonusStr = odds.bonus.length
        ? odds.bonus.slice(0, 3).map((b) => `${b.abilityName} ${b.pct}%`).join(' | ')
        : 'None';
      extraHtml = `
        <div style="font-size:10px; margin-top:2px;">Passive Perc: <strong>${passivePerc}</strong> · Resource Scale: <strong>${unit.resourceScale ?? 5}/10</strong></div>
        ${spottedNames.length > 0 ? `<div style="font-size:9.5px; margin-top:2px;"><strong>Spotted Weaknesses:</strong> ${escapeHtml(spottedNames.join(', '))}</div>` : ''}
        <div style="margin-top:6px; padding-top:2px;">
          <div style="font-size:13px; font-weight:700;">AI Action Probability</div>
          ${actionRows || '<div style="font-size:10px;">No valid actions</div>'}
          <div style="font-size:9.5px; color:var(--ink-muted); margin-top:3px;">Bonus: ${bonusStr}</div>
        </div>
      `;
    } else {
      const tgtId = predictInitialTarget(unit, engine.units);
      const tgt = tgtId ? engine.units.find((u) => u.id === tgtId) : null;
      const absHtml = unit.abilities
        .map((a) => `<li><strong>${a.name}</strong>: ${a.description}</li>`)
        .join('');
      const allWeak = Array.from(
        new Set([
          ...(unit.vulnerabilities ?? []),
          ...(unit.brandedWeakness ? [unit.brandedWeakness] : []),
        ]),
      );
      const vulnHtml = allWeak.length
        ? `<div style="font-size:10px; margin-top:3px;"><strong>Weak (2×):</strong> ${allWeak.map((v) => v.toUpperCase()).join(', ')}</div>`
        : '';
      const actBrokenHtml =
        (unit.actBrokenUntil ?? 0) > engine.time
          ? `<div style="font-size:10px; margin-top:2px; font-weight:700;">⚡ ACT BROKEN (${(unit.actBrokenUntil! - engine.time).toFixed(1)}s — Advantage Exposed)</div>`
          : '';
      const resParts = [
        ...(unit.immunities ?? []).map((x) => `${x.toUpperCase()} (IMM)`),
        ...(unit.resistances ?? []).map((x) => `${x.toUpperCase()} (½×)`),
      ];
      const resHtml = resParts.length
        ? `<div style="font-size:10px; margin-top:2px;"><strong>Resists:</strong> ${resParts.join(', ')}</div>`
        : '';
      const traitsHtml = unit.enemyTraits?.length
        ? `<div style="font-size:10px; margin-top:3px;"><strong>Strengths:</strong> ${unit.enemyTraits.map((t) => ENEMY_TRAIT_META[t]?.label ?? t).join(' · ')}</div>`
        : '';
      const noteHtml = unit.tacticalNote
        ? `<div style="font-size:9.5px; margin-top:2px; font-style:italic;">${unit.tacticalNote}</div>`
        : '';
      extraHtml = `
        <div style="margin-top:4px; font-size:10px; color:var(--crimson); font-weight:700;">
          Initial Target Intent: ${tgt ? tgt.name : 'Nearest Hero'}
        </div>
        ${actBrokenHtml}${vulnHtml}${resHtml}${traitsHtml}${noteHtml}
        <ul class="dossier-abilities">${absHtml}</ul>
      `;
    }

    const enemyPortraitClass =
      unit.team === 'enemy' && hasHeroSpriteSheet(unit.visualKind) ? 'enemy-rival-portrait' : '';

    this.el.innerHTML = `
      <div style="display:flex; gap:8px; align-items:center; margin-bottom:4px;">
        <img class="${enemyPortraitClass}" src="${portraitUrl}" width="28" height="28" style="width:28px;height:28px;image-rendering:${hasHeroSpriteSheet(unit.visualKind) ? 'auto' : 'pixelated'};border:1.5px solid #000;border-radius:3px;flex-shrink:0;object-fit:contain;" alt="" />
        <div style="min-width:0;">
          <div class="dossier-title title-font">${escapeHtml(unit.name)} (${escapeHtml(unit.displayTitle)})</div>
          <div class="dossier-sub">${escapeHtml(unit.classOrKind)} · ${unit.archetype.toUpperCase()}</div>
        </div>
      </div>
      <div>HP: <strong>${unit.hp}/${unit.maxHp}</strong> · AC: <strong>${effectiveAc(unit)}</strong> · SPD: ${unit.speedFt} ft</div>
      <div style="font-size:10px; margin:2px 0;">${statsLine}</div>
      ${
        unit.team === 'hero'
          ? `<div style="font-size:10px;">Align: <strong>${alignmentLabel(unit.alignment)}</strong> · Trait: <strong>${trait.name}</strong></div>`
          : ''
      }
      ${extraHtml}
    `;

    const scale =
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale') || '1') ||
      1;
    const vw = window.innerWidth / scale;
    const vh = window.innerHeight / scale;
    const x = Math.min(vw - 280, clientX / scale + 16);
    const y = Math.min(vh - 260, Math.max(54, clientY / scale + 16));
    this.el.style.left = `${x}px`;
    this.el.style.top = `${y}px`;
    this.el.classList.add('visible');
  }

  public dispose(): void {
    this.el.remove();
  }
}
