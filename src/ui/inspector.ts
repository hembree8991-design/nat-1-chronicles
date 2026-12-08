import { getPortraitDataUrl } from '../render/spriteFactory';
import type { AbilityName, ActionProbabilityEntry, UnitState } from '../sim/types';

const ABILITIES: readonly AbilityName[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export class UnitInspector {
  private layer: HTMLElement;
  private card: HTMLElement;
  private inspectedUnitId: string | null = null;
  private onClose?: () => void;

  constructor(hudLayer: HTMLElement, onClose?: () => void) {
    this.layer = hudLayer;
    this.onClose = onClose;

    this.card = document.createElement('div');
    this.card.className = 'parchment-card inspector-card';
    this.card.style.display = 'none';
    this.layer.appendChild(this.card);
  }

  getInspectedUnitId(): string | null {
    return this.inspectedUnitId;
  }

  open(unit: UnitState, probs: ActionProbabilityEntry[], intentTargetName: string | null): void {
    this.inspectedUnitId = unit.id;
    this.render(unit, probs, intentTargetName);
    this.card.style.display = 'block';
  }

  refresh(unit: UnitState | undefined, probs: ActionProbabilityEntry[], intentTargetName: string | null): void {
    if (!this.inspectedUnitId) return;
    if (!unit) {
      this.close();
      return;
    }
    this.render(unit, probs, intentTargetName);
  }

  close(): void {
    this.inspectedUnitId = null;
    this.card.style.display = 'none';
  }

  private render(unit: UnitState, probs: ActionProbabilityEntry[], intentTargetName: string | null): void {
    const portraitUrl = getPortraitDataUrl(unit.spriteKey);
    const hpText = unit.isDead
      ? 'DEAD'
      : unit.isDowned
        ? `DOWNED (${unit.deathSaveSuccesses}✓/${unit.deathSaveFailures}✗)`
        : `${unit.hp}/${unit.maxHp}`;

    const roleLabel = unit.classId
      ? `Lvl ${unit.level} ${unit.classId.toUpperCase()}`
      : unit.isBoss
        ? `Boss • Lvl ${unit.level}`
        : `Lvl ${unit.level} ${unit.archetype?.replace('_', ' ') ?? 'Enemy'}`;

    const statCells = ABILITIES.map((ab) => {
      const score = unit.abilities[ab];
      const mod = Math.floor((score - 10) / 2);
      const cls = score >= 16 ? 'stat-cell high' : score <= 8 ? 'stat-cell low' : 'stat-cell';
      return `<div class="${cls}">
        <div style="font-weight:700;text-transform:uppercase;">${ab}</div>
        <div class="font-mono" style="font-weight:700;">${score}</div>
        <div class="font-mono" style="font-size:9px;">${mod >= 0 ? '+' : ''}${mod}</div>
      </div>`;
    }).join('');

    const slotEntries = Object.entries(unit.maxSpellSlots)
      .filter(([, max]) => max > 0)
      .map(([lvl, max]) => `L${lvl}: ${unit.spellSlots[Number(lvl)] ?? 0}/${max}`)
      .join(' • ');

    const statusTags: string[] = [];
    if (unit.concentratingOn) {
      statusTags.push(
        `<span class="badge kw-term" data-keyword="concentration" style="background:#065f46;color:#d1fae5;border-color:#10b981;">Conc: ${this.escape(unit.concentratingOn)}</span>`,
      );
    }
    if (unit.woundedStacks > 0) {
      statusTags.push(
        `<span class="badge kw-term" data-keyword="wounded" style="background:#7f1d1d;color:#fee2e2;border-color:#ef4444;">Wounded x${unit.woundedStacks}</span>`,
      );
    }
    for (const st of unit.activeStatuses) {
      statusTags.push(
        `<span class="badge" style="background:rgba(110,78,37,0.18);color:#241911;border-color:#8a693b;">${this.escape(st.label)} (${st.remainingSeconds.toFixed(0)}s)</span>`,
      );
    }

    const probsHtml =
      probs.length > 0
        ? probs
            .slice(0, 5)
            .map(
              (p) => `<div style="display:flex;justify-content:space-between;gap:6px;font-size:10.5px;padding:1px 0;">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${this.escape(p.actionName)}</span>
                <span class="font-mono" style="font-weight:700;color:#78350f;">${Math.round(p.probability * 100)}%</span>
              </div>`,
            )
            .join('')
        : `<div style="font-size:10.5px;color:var(--sepia-muted);">No active actions available.</div>`;

    this.card.innerHTML = `
      <div class="inspector-header">
        <div style="display:flex;align-items:center;gap:7px;min-width:0;">
          <img src="${portraitUrl}" alt="${this.escape(unit.name)}" style="width:36px;height:36px;border:1.5px solid #6e4e25;border-radius:3px;background:#111827;image-rendering:pixelated;flex-shrink:0;" />
          <div style="min-width:0;">
            <div class="font-display" style="font-weight:700;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.escape(unit.name)}</div>
            <div style="font-size:10.5px;color:var(--sepia-muted);">${this.escape(roleLabel)}</div>
          </div>
        </div>
        <button type="button" class="inspector-close" title="Close Inspector">×</button>
      </div>

      <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;margin-bottom:4px;">
        <span>HP: <span class="font-mono">${this.escape(hpText)}</span></span>
        <span>AC: <span class="font-mono">${unit.ac}</span></span>
        <span class="kw-term" data-keyword="reach">Reach: <span class="font-mono">${unit.attackReach.toFixed(1)}</span></span>
      </div>

      <div style="font-size:10.5px;margin-bottom:4px;">
        <strong>Alignment:</strong> ${this.escape(unit.alignment.label)}<br/>
        <strong>Trait:</strong> <span class="kw-term" data-keyword="${this.escape(unit.trait.id)}">${this.escape(unit.trait.name)}</span>
        <div style="color:var(--sepia-muted);font-size:10px;">${this.escape(unit.trait.summary)}</div>
      </div>

      ${
        intentTargetName
          ? `<div style="font-size:10.5px;color:#991b1b;font-weight:700;margin-bottom:4px;">Target Intent: ${this.escape(intentTargetName)}</div>`
          : ''
      }

      <div class="stat-grid">${statCells}</div>

      ${
        slotEntries
          ? `<div style="font-size:10.5px;margin-bottom:4px;"><strong>Spell Slots:</strong> <span class="font-mono">${this.escape(slotEntries)}</span></div>`
          : ''
      }

      ${
        statusTags.length > 0
          ? `<div style="display:flex;flex-wrap:wrap;gap:3px;margin-bottom:5px;">${statusTags.join('')}</div>`
          : ''
      }

      <div style="border-top:1px solid rgba(110,78,37,0.35);padding-top:4px;margin-top:4px;">
        <div style="font-size:10.5px;font-weight:700;margin-bottom:2px;">AI Action Weights</div>
        ${probsHtml}
      </div>
    `;

    const closeBtn = this.card.querySelector('.inspector-close');
    closeBtn?.addEventListener('click', () => {
      this.close();
      this.onClose?.();
    });
  }

  private escape(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
