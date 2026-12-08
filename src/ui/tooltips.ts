import type { ActionProbabilityEntry, UnitState } from '../sim/types';

export interface KeywordDefinition {
  term: string;
  description: string;
}

const FALLBACK_KEYWORDS: Record<string, KeywordDefinition> = {
  concentration: {
    term: 'Concentration',
    description:
      'Active focus spell. Taking damage triggers a CON save (DC 10 or half damage). Casting a second Concentration spell shatters the first.',
  },
  advantage: {
    term: 'Advantage',
    description: 'Roll two d20s and take the higher result.',
  },
  disadvantage: {
    term: 'Disadvantage',
    description: 'Roll two d20s and take the lower result.',
  },
  wounded: {
    term: 'Wounded',
    description: 'Applied upon recovering from 0 HP: -10% Max HP per stack until Long Rest.',
  },
  reach: {
    term: 'Reach',
    description: 'Melee threat radius around a unit. Moving out of reach provokes an Opportunity Attack.',
  },
  opportunity_attack: {
    term: 'Opportunity Attack',
    description: 'Reaction melee strike triggered when an adjacent foe moves out of melee reach.',
  },
  glory_hound: {
    term: 'Glory Hound',
    description: 'AI Quirk: Doubles damage/finisher weights and halves support/healing weights.',
  },
  trigger_happy: {
    term: 'Trigger-Happy',
    description: 'AI Quirk: Eagerly fires high-level spells immediately, even risking friendly fire or breaking Concentration.',
  },
  stalwart: {
    term: 'Stalwart',
    description: 'AI Quirk: Holds the front line, favors defensive discipline and Second Wind self-sustain.',
  },
  opportunist: {
    term: 'Opportunist',
    description: 'AI Quirk: Targets wounded or flanked foes to maximize Sneak Attack damage.',
  },
  legendary_resistance: {
    term: 'Legendary Resistance',
    description: 'Boss trait: Automatically converts a failed hard-CC saving throw into a success.',
  },
  dm_inspiration: {
    term: 'DM Inspiration',
    description: 'Spend a charge during a hero 0.6s cast wind-up (or press 1-4) to freeze time, roll a veto d20, and force an AI reroll.',
  },
  sudden_death: {
    term: 'Sudden Death',
    description: 'At 75s elapsed, stacking fatigue adds +25% damage and -25% healing every 10s.',
  },
  sneak_attack: {
    term: 'Sneak Attack',
    description: 'Rogue bonus +2d6 damage when attacking with Advantage or an ally adjacent to the target.',
  },
  shield: {
    term: 'Shield',
    description: 'Reaction spell: +5 AC flash when an incoming attack would hit.',
  },
  uncanny_dodge: {
    term: 'Uncanny Dodge',
    description: 'Rogue Reaction: Halves incoming attack damage once per round.',
  },
  haste: {
    term: 'Haste',
    description: 'Concentration buff: Accelerates Action Timer and grants +2 AC. Breaking Concentration inflicts Lethargy.',
  },
  web: {
    term: 'Web',
    description: 'Concentration control zone: Slows movement and threatens to restrain foes inside.',
  },
  boss_relic: {
    term: 'Boss Relic Slots',
    description: 'Party-wide Act Boss relics unlock in Milestone 2/3 Roguelike runs.',
  },
  consumable_belt: {
    term: 'Consumable Belt',
    description: '4-slot party belt for potions & scrolls usable during Staging (Milestone 2).',
  },
};

export class TooltipManager {
  private layer: HTMLElement;
  private card: HTMLElement;
  private visible = false;
  private extraKeywords: Record<string, KeywordDefinition> = {};

  constructor(tooltipLayer: HTMLElement) {
    this.layer = tooltipLayer;
    this.card = document.createElement('div');
    this.card.className = 'rpg-panel floating-tooltip';
    this.card.style.display = 'none';
    this.layer.appendChild(this.card);
  }

  registerKeywords(defs: Record<string, string | { term?: string; title?: string; description?: string; summary?: string }>): void {
    for (const [key, val] of Object.entries(defs)) {
      const normalized = key.toLowerCase().replace(/[\s-]+/g, '_');
      if (typeof val === 'string') {
        this.extraKeywords[normalized] = { term: key, description: val };
      } else if (val && typeof val === 'object') {
        this.extraKeywords[normalized] = {
          term: val.term ?? val.title ?? key,
          description: val.description ?? val.summary ?? '',
        };
      }
    }
  }

  attachKeywordDelegation(rootEl: HTMLElement): void {
    rootEl.addEventListener('mouseover', (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest('[data-keyword]') as HTMLElement | null;
      if (!target) return;
      const key = target.dataset.keyword;
      if (!key) return;
      this.showKeyword(key, { x: ev.clientX, y: ev.clientY });
    });

    rootEl.addEventListener('mousemove', (ev) => {
      if (!this.visible) return;
      const target = (ev.target as HTMLElement | null)?.closest('[data-keyword]') as HTMLElement | null;
      if (!target) return;
      this.positionNear(ev.clientX, ev.clientY);
    });

    rootEl.addEventListener('mouseout', (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest('[data-keyword]') as HTMLElement | null;
      if (!target) return;
      const related = ev.relatedTarget as HTMLElement | null;
      if (related && target.contains(related)) return;
      this.hide();
    });
  }

  showKeyword(rawKey: string, pos: { x: number; y: number }): void {
    const key = rawKey.toLowerCase().replace(/[\s-]+/g, '_');
    const def = this.extraKeywords[key] ?? FALLBACK_KEYWORDS[key];
    if (!def) return;
    this.showCustom(def.term, `<div>${this.escape(def.description)}</div>`, pos);
  }

  showUnitHover(
    unit: UnitState,
    probs: ActionProbabilityEntry[],
    intentTargetName: string | null,
    pos: { x: number; y: number },
  ): void {
    const hpText = unit.isDead ? 'DEAD' : unit.isDowned ? 'DOWNED (0 HP)' : `${unit.hp}/${unit.maxHp} HP`;
    const header = `<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:4px;">
      <strong style="color:#ffd97d;">${this.escape(unit.name)}</strong>
      <span class="font-mono" style="color:#bae6fd;">AC ${unit.ac} • ${hpText}</span>
    </div>`;

    let body = `<div style="font-size:10.5px;color:#d8b46a;margin-bottom:4px;">Trait: ${this.escape(unit.trait.name)} • ${this.escape(unit.alignment.label)}</div>`;

    if (unit.team === 'enemy' && intentTargetName) {
      body += `<div style="font-size:11px;color:#fecaca;margin-bottom:4px;">Intent Target: <strong>${this.escape(intentTargetName)}</strong></div>`;
    }

    if (probs.length > 0) {
      const top = probs.slice(0, 4);
      body += `<div style="border-top:1px solid rgba(216,180,106,0.3);padding-top:4px;font-size:10.5px;">
        <div style="color:#cbd5e1;margin-bottom:2px;">AI Action Odds:</div>
        ${top
          .map(
            (p) =>
              `<div style="display:flex;justify-content:space-between;gap:8px;">
                <span>${this.escape(p.actionName)}</span>
                <span class="font-mono" style="color:#ffd97d;">${Math.round(p.probability * 100)}%</span>
              </div>`,
          )
          .join('')}
      </div>`;
    }

    this.card.innerHTML = header + body;
    this.card.style.display = 'block';
    this.visible = true;
    this.positionNear(pos.x, pos.y);
  }

  showCustom(title: string, bodyHtml: string, pos: { x: number; y: number }): void {
    this.card.innerHTML = `<div style="font-weight:700;color:#ffd97d;margin-bottom:3px;">${this.escape(title)}</div>${bodyHtml}`;
    this.card.style.display = 'block';
    this.visible = true;
    this.positionNear(pos.x, pos.y);
  }

  hide(): void {
    if (!this.visible) return;
    this.visible = false;
    this.card.style.display = 'none';
  }

  private positionNear(clientX: number, clientY: number): void {
    const pad = 12;
    const offset = 14;
    const rect = this.card.getBoundingClientRect();
    let x = clientX + offset;
    let y = clientY + offset;

    if (x + rect.width + pad > window.innerWidth) {
      x = Math.max(pad, clientX - rect.width - offset);
    }
    if (y + rect.height + pad > window.innerHeight) {
      y = Math.max(pad, clientY - rect.height - offset);
    }

    this.card.style.left = `${Math.round(x)}px`;
    this.card.style.top = `${Math.round(y)}px`;
  }

  private escape(s: string): string {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}
