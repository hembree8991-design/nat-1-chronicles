import type { CombatEvent } from '../sim/types';

interface TrayRollDisplay {
  title: string;
  d20: number;
  summary: string;
  subline: string;
}

export class DiceTray {
  private container: HTMLElement;
  private el: HTMLElement;
  private hideTimer: number | null = null;

  constructor(hudLayer: HTMLElement) {
    this.container = hudLayer;
    this.el = document.createElement('div');
    this.el.className = 'rpg-panel dice-tray';
    this.el.style.display = 'none';
    this.container.appendChild(this.el);
  }

  consumeEvents(events: CombatEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'INITIATIVE_ROLLED') {
        const sorted = [...ev.rolls].sort((a, b) => b.total - a.total);
        const top = sorted[0];
        if (!top) continue;
        const summaryLine = sorted
          .slice(0, 4)
          .map((r) => `${r.unitName.split(' ')[0]} ${r.total}`)
          .join(' • ');
        this.showRoll({
          title: 'Opening Initiative',
          d20: top.d20,
          summary: `${top.unitName} leads (${top.d20}${top.modifier >= 0 ? '+' : ''}${top.modifier} = ${top.total})`,
          subline: summaryLine,
        });
      } else if (ev.type === 'DEATH_SAVE_ROLLED') {
        const resultLabel = ev.success ? 'SUCCESS' : 'FAILURE';
        this.showRoll({
          title: 'Death Saving Throw',
          d20: ev.d20,
          summary: `${ev.unitName}: ${ev.d20}${ev.modifier >= 0 ? `+${ev.modifier}` : ev.modifier} = ${ev.total} (${resultLabel})`,
          subline: `Successes ${ev.successes}/3 • Failures ${ev.failures}/3`,
        });
      } else if (ev.type === 'BOSS_LEGENDARY_RESISTANCE') {
        this.showRoll({
          title: 'Boss Legendary Resistance',
          d20: ev.d20,
          summary: `${ev.unitName} failed (${ev.total} vs DC ${ev.dc}) → AUTO-SUCCEEDS!`,
          subline: `${ev.spellName} resisted (${ev.remaining} left)`,
        });
      } else if (ev.type === 'INSPIRATION_REROLL') {
        this.showRoll({
          title: 'DM Inspiration Veto!',
          d20: ev.d20,
          summary: `${ev.unitName} vetoed ${ev.vetoedActionName}`,
          subline: `Rerolled → ${ev.newActionName} (${ev.chargesLeft} charges left)`,
        });
      }
    }
  }

  showRoll(roll: TrayRollDisplay, durationMs = 1550): void {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }

    const badgeClass =
      roll.d20 === 20 ? 'd20-badge nat20' : roll.d20 === 1 ? 'd20-badge nat1' : 'd20-badge';

    this.el.innerHTML = `
      <div class="dice-tray-title">${this.escape(roll.title)}</div>
      <div class="dice-die-row">
        <div class="${badgeClass}">${roll.d20}</div>
        <div style="min-width:0;flex:1;">
          <div style="font-size:11.5px;font-weight:700;color:#f7efd8;">${this.escape(roll.summary)}</div>
          <div style="font-size:10px;color:#d8b46a;margin-top:2px;">${this.escape(roll.subline)}</div>
        </div>
      </div>
    `;
    this.el.style.display = 'block';

    this.hideTimer = window.setTimeout(() => {
      this.el.style.display = 'none';
      this.hideTimer = null;
    }, durationMs);
  }

  hide(): void {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    this.el.style.display = 'none';
  }

  private escape(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
