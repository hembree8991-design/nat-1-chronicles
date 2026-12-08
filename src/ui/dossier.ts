import { alignmentLabel } from '../data/alignments.ts';
import { TRAITS } from '../data/traits.ts';
import { predictInitialTarget, previewActionOdds } from '../sim/ai.ts';
import type { CombatEngine } from '../sim/combatEngine.ts';
import { effectiveAc } from '../sim/rules5e.ts';
import type { Unit } from '../sim/types.ts';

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

    let extraHtml = '';
    if (unit.team === 'hero') {
      const odds = previewActionOdds(unit, engine.units, engine.summons);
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
        <div style="margin-top:6px; border-top:1px solid rgba(90,60,36,0.35); padding-top:4px;">
          <div style="font-size:10px; font-weight:700; text-transform:uppercase;">AI Action Probability</div>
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
      extraHtml = `
        <div style="margin-top:4px; font-size:10px; color:var(--crimson); font-weight:700;">
          Initial Target Intent: ${tgt ? tgt.name : 'Nearest Hero'}
        </div>
        <ul class="dossier-abilities">${absHtml}</ul>
      `;
    }

    this.el.innerHTML = `
      <div class="dossier-title title-font">${unit.name} (${unit.displayTitle})</div>
      <div class="dossier-sub">${unit.classOrKind} · ${unit.archetype.toUpperCase()}</div>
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
