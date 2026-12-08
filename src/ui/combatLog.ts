import type { CombatEvent } from '../sim/types';

type LogFilter = 'all' | 'rolls' | 'ai';

interface LogEntry {
  text: string;
  filterTag: 'rolls' | 'ai' | 'other';
  styleClass: string;
}

export class CombatLog {
  private layer: HTMLElement;
  private pillBtn: HTMLButtonElement;
  private drawer: HTMLElement;
  private entriesEl: HTMLElement;
  private unreadBadge: HTMLElement;
  private scrollNotice: HTMLButtonElement;
  private open = false;
  private filter: LogFilter = 'all';
  private entries: LogEntry[] = [];
  private unreadCount = 0;
  private autoScroll = true;
  private visible = false;
  private onUiClick?: () => void;

  constructor(hudLayer: HTMLElement, onUiClick?: () => void) {
    this.layer = hudLayer;
    this.onUiClick = onUiClick;

    // Collapsed pill (default state)
    this.pillBtn = document.createElement('button');
    this.pillBtn.type = 'button';
    this.pillBtn.className = 'rpg-panel rpg-btn log-pill';
    this.pillBtn.innerHTML = `<span>Log [L]</span><span class="log-unread" style="display:none;">0</span>`;
    this.unreadBadge = this.pillBtn.querySelector('.log-unread') as HTMLElement;
    this.pillBtn.addEventListener('click', () => {
      this.onUiClick?.();
      this.setOpen(true);
    });

    // Expanded drawer (max 290px wide, max 42vh tall)
    this.drawer = document.createElement('div');
    this.drawer.className = 'rpg-panel log-drawer';
    this.drawer.style.display = 'none';

    const header = document.createElement('div');
    header.className = 'log-header';
    header.innerHTML = `<span style="font-weight:700;color:#ffd97d;font-size:12px;">Combat Log [L]</span>`;

    const minBtn = document.createElement('button');
    minBtn.type = 'button';
    minBtn.className = 'rpg-btn';
    minBtn.style.padding = '1px 7px';
    minBtn.title = 'Minimize Combat Log';
    minBtn.textContent = '−';
    minBtn.addEventListener('click', () => {
      this.onUiClick?.();
      this.setOpen(false);
    });
    header.appendChild(minBtn);

    const tabs = document.createElement('div');
    tabs.className = 'log-tabs';
    const tabDefs: Array<{ id: LogFilter; label: string }> = [
      { id: 'all', label: 'All' },
      { id: 'rolls', label: 'Rolls' },
      { id: 'ai', label: 'AI' },
    ];
    for (const t of tabDefs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = t.id === this.filter ? 'rpg-btn active' : 'rpg-btn';
      btn.style.padding = '1px 8px';
      btn.style.fontSize = '10.5px';
      btn.dataset.filter = t.id;
      btn.textContent = t.label;
      btn.addEventListener('click', () => {
        this.onUiClick?.();
        this.setFilter(t.id);
      });
      tabs.appendChild(btn);
    }

    this.entriesEl = document.createElement('div');
    this.entriesEl.className = 'log-entries';
    this.entriesEl.addEventListener('scroll', () => {
      const distFromBottom =
        this.entriesEl.scrollHeight - this.entriesEl.scrollTop - this.entriesEl.clientHeight;
      this.autoScroll = distFromBottom <= 14;
      this.scrollNotice.style.display = this.autoScroll ? 'none' : 'block';
    });

    this.scrollNotice = document.createElement('button');
    this.scrollNotice.type = 'button';
    this.scrollNotice.className = 'rpg-btn';
    this.scrollNotice.style.display = 'none';
    this.scrollNotice.style.margin = '2px 8px 5px';
    this.scrollNotice.style.fontSize = '10px';
    this.scrollNotice.textContent = '↓ Resume auto-scroll';
    this.scrollNotice.addEventListener('click', () => {
      this.autoScroll = true;
      this.scrollNotice.style.display = 'none';
      this.entriesEl.scrollTop = this.entriesEl.scrollHeight;
    });

    this.drawer.append(header, tabs, this.entriesEl, this.scrollNotice);
    this.layer.append(this.pillBtn, this.drawer);
    this.setVisible(false);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.syncVisibility();
  }

  setOpen(open: boolean): void {
    this.open = open;
    if (open) {
      this.unreadCount = 0;
      this.updateUnreadBadge();
    }
    this.syncVisibility();
    if (open && this.autoScroll) {
      this.entriesEl.scrollTop = this.entriesEl.scrollHeight;
    }
  }

  toggle(): void {
    this.setOpen(!this.open);
  }

  isOpen(): boolean {
    return this.open;
  }

  clear(): void {
    this.entries = [];
    this.unreadCount = 0;
    this.autoScroll = true;
    this.scrollNotice.style.display = 'none';
    this.updateUnreadBadge();
    this.renderEntries();
  }

  private setFilter(filter: LogFilter): void {
    this.filter = filter;
    const buttons = this.drawer.querySelectorAll<HTMLButtonElement>('.log-tabs button');
    buttons.forEach((b) => {
      b.classList.toggle('active', b.dataset.filter === filter);
    });
    this.renderEntries();
  }

  private syncVisibility(): void {
    if (!this.visible) {
      this.pillBtn.style.display = 'none';
      this.drawer.style.display = 'none';
      return;
    }
    this.pillBtn.style.display = this.open ? 'none' : 'inline-flex';
    this.drawer.style.display = this.open ? 'flex' : 'none';
  }

  consumeEvents(events: CombatEvent[]): void {
    if (events.length === 0) return;
    let added = false;

    for (const ev of events) {
      const formatted = this.formatEvent(ev);
      if (!formatted) continue;
      this.entries.push(formatted);
      if (this.entries.length > 180) {
        this.entries.shift();
      }
      if (!this.open) {
        this.unreadCount++;
      }
      added = true;
    }

    if (added) {
      this.updateUnreadBadge();
      this.renderEntries();
    }
  }

  private formatEvent(ev: CombatEvent): LogEntry | null {
    const t = ev.timestamp.toFixed(1) + 's';
    switch (ev.type) {
      case 'INITIATIVE_ROLLED': {
        const order = [...ev.rolls]
          .sort((a, b) => b.total - a.total)
          .slice(0, 4)
          .map((r) => `${r.unitName.split(' ')[0]} ${r.total}`)
          .join(', ');
        return { text: `[${t}] Initiative: ${order}…`, filterTag: 'rolls', styleClass: 'cat-roll' };
      }
      case 'CAST_WINDUP_START':
        return {
          text: `[${t}] ${ev.windup.unitName} winds up ${ev.windup.actionName}`,
          filterTag: 'ai',
          styleClass: 'cat-ai',
        };
      case 'SPELL_CAST':
        return {
          text: `[${t}] ${ev.unitName} casts ${ev.actionName}`,
          filterTag: 'ai',
          styleClass: 'cat-ai',
        };
      case 'ATTACK_ROLLED': {
        const mod = ev.modifier >= 0 ? `+${ev.modifier}` : `${ev.modifier}`;
        const tag = ev.isCrit ? 'CRIT!' : ev.isNatOne ? 'NAT 1!' : ev.hit ? 'HIT' : 'MISS';
        const cls = ev.isCrit ? 'cat-crit' : ev.isNatOne ? 'cat-nat1' : 'cat-roll';
        return {
          text: `[${t}] ${ev.attackerName} vs ${ev.targetName} (${ev.actionName}): d20(${ev.d20})${mod}=${ev.total} vs AC ${ev.targetAc} → ${tag}`,
          filterTag: 'rolls',
          styleClass: cls,
        };
      }
      case 'DAMAGE_DEALT':
        return {
          text: `[${t}] ${ev.targetName} takes ${ev.amount} ${ev.damageType}${ev.isFriendlyFire ? ' (FRIENDLY FIRE)' : ''}`,
          filterTag: 'other',
          styleClass: ev.isCrit ? 'cat-crit' : '',
        };
      case 'HEAL_APPLIED':
        return {
          text: `[${t}] ${ev.sourceName} heals ${ev.targetName} for +${ev.amount} HP`,
          filterTag: 'other',
          styleClass: '',
        };
      case 'CONCENTRATION_BROKEN':
        return {
          text: `[${t}] ${ev.unitName} loses Concentration on ${ev.spellName} (${ev.reason})`,
          filterTag: 'rolls',
          styleClass: 'cat-nat1',
        };
      case 'REACTION_TRIGGERED':
        return {
          text: `[${t}] Reaction: ${ev.unitName} uses ${ev.reactionName} (${ev.detail})`,
          filterTag: 'ai',
          styleClass: 'cat-ai',
        };
      case 'INSPIRATION_REROLL':
        return {
          text: `[${t}] DM Veto on ${ev.unitName}: ${ev.vetoedActionName} → ${ev.newActionName} (d20=${ev.d20})`,
          filterTag: 'ai',
          styleClass: 'cat-crit',
        };
      case 'AI_BLUNDER_RECORDED':
        return {
          text: `[${t}] AI Blunder (${ev.blunder.unitName}): ${ev.blunder.summary}`,
          filterTag: 'ai',
          styleClass: 'cat-nat1',
        };
      case 'DEATH_SAVE_ROLLED':
        return {
          text: `[${t}] ${ev.unitName} Death Save: d20(${ev.d20})=${ev.total} → ${ev.success ? 'Success' : 'Failure'} (${ev.successes}/${ev.failures})`,
          filterTag: 'rolls',
          styleClass: ev.success ? 'cat-roll' : 'cat-nat1',
        };
      case 'BOSS_PHASE_CHANGE':
        return {
          text: `[${t}] ${ev.unitName} enters PHASE 2 ENRAGE!`,
          filterTag: 'other',
          styleClass: 'cat-nat1',
        };
      case 'BOSS_LEGENDARY_RESISTANCE':
        return {
          text: `[${t}] ${ev.unitName} spends Legendary Resistance vs ${ev.spellName}!`,
          filterTag: 'rolls',
          styleClass: 'cat-ai',
        };
      case 'LEGENDARY_ACTION':
        return {
          text: `[${t}] Legendary Action: ${ev.unitName} uses ${ev.actionName}`,
          filterTag: 'ai',
          styleClass: 'cat-ai',
        };
      case 'SUDDEN_DEATH_TICK':
        return {
          text: `[${t}] Sudden Death x${ev.stacks}: +${ev.bonusDamagePct}% dmg, -${ev.healingReductionPct}% heal`,
          filterTag: 'other',
          styleClass: 'cat-nat1',
        };
      case 'COMBAT_ENDED':
        return {
          text: `[${t}] Combat ended: ${ev.outcome.toUpperCase()}`,
          filterTag: 'other',
          styleClass: ev.outcome === 'victory' ? 'cat-crit' : 'cat-nat1',
        };
      default:
        return null;
    }
  }

  private updateUnreadBadge(): void {
    if (this.unreadCount > 0 && !this.open) {
      this.unreadBadge.textContent = String(Math.min(99, this.unreadCount));
      this.unreadBadge.style.display = 'inline-block';
    } else {
      this.unreadBadge.style.display = 'none';
    }
  }

  private renderEntries(): void {
    const filtered =
      this.filter === 'all'
        ? this.entries
        : this.entries.filter((e) => e.filterTag === this.filter);

    this.entriesEl.innerHTML = filtered
      .map((e) => `<div class="log-entry ${e.styleClass}">${this.escape(e.text)}</div>`)
      .join('');

    if (this.autoScroll) {
      this.entriesEl.scrollTop = this.entriesEl.scrollHeight;
    }
  }

  private escape(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
