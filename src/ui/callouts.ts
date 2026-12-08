import type {
  ActiveCastWindup,
  CombatEvent,
  CombatStateSnapshot,
  SettingsState,
  Vec2,
} from '../sim/types';

export type WorldToScreenFn = (pos: { x: number; y: number; z: number }) => {
  x: number;
  y: number;
  visible: boolean;
};

interface FloatingPopup {
  id: number;
  text: string;
  cssClass: string;
  worldPos: Vec2;
  offsetX: number;
  offsetY: number;
  age: number;
  duration: number;
  el: HTMLElement;
}

export class CalloutManager {
  private layer: HTMLElement;
  private bubbleNodes = new Map<string, HTMLElement>();
  private popups: FloatingPopup[] = [];
  private nextPopupId = 1;
  private worldToScreen: WorldToScreenFn;
  private onVetoHero: (unitId: string) => void;
  private settings: SettingsState;

  constructor(
    calloutLayer: HTMLElement,
    worldToScreen: WorldToScreenFn,
    onVetoHero: (unitId: string) => void,
    settings: SettingsState,
  ) {
    this.layer = calloutLayer;
    this.worldToScreen = worldToScreen;
    this.onVetoHero = onVetoHero;
    this.settings = { ...settings };
  }

  applySettings(settings: SettingsState): void {
    this.settings = { ...settings };
  }

  clear(): void {
    for (const el of this.bubbleNodes.values()) {
      el.remove();
    }
    this.bubbleNodes.clear();

    for (const p of this.popups) {
      p.el.remove();
    }
    this.popups = [];
  }

  consumeEvents(events: CombatEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'ATTACK_ROLLED' && this.settings.showDiceMath) {
        const mod = ev.modifier >= 0 ? `+${ev.modifier}` : `${ev.modifier}`;
        if (ev.isCrit) {
          this.spawnPopup(`CRIT! d20(20)${mod}`, 'crit', { x: 0, z: 0 }, ev.targetId);
        } else if (ev.isNatOne) {
          this.spawnPopup(`NAT 1!`, 'nat1', { x: 0, z: 0 }, ev.attackerId);
        } else if (!ev.hit) {
          this.spawnPopup(`MISS (${ev.d20}${mod})`, 'info', { x: 0, z: 0 }, ev.targetId);
        }
      } else if (ev.type === 'DAMAGE_DEALT' && this.settings.showFloatingNumbers) {
        const txt = ev.isCrit ? `-${ev.amount}!` : `-${ev.amount}`;
        this.spawnPopup(txt, ev.isCrit ? 'crit' : 'damage', ev.pos);
      } else if (ev.type === 'HEAL_APPLIED' && this.settings.showFloatingNumbers) {
        this.spawnPopup(`+${ev.amount}`, 'heal', ev.pos);
      } else if (ev.type === 'CONCENTRATION_BROKEN') {
        this.spawnPopup(`Conc Broken!`, 'nat1', ev.pos);
      } else if (ev.type === 'REACTION_TRIGGERED') {
        this.spawnPopup(`${ev.reactionName}!`, 'info', ev.pos);
      } else if (ev.type === 'INSPIRATION_REROLL') {
        this.spawnPopup(`VETO! d20(${ev.d20})`, 'crit', ev.pos);
      } else if (ev.type === 'BOSS_LEGENDARY_RESISTANCE') {
        this.spawnPopup(`LEGENDARY RESIST!`, 'crit', ev.pos);
      }
    }
  }

  private pendingUnitPopups = new Map<string, Array<{ text: string; cssClass: string }>>();

  private spawnPopup(text: string, cssClass: string, pos: Vec2, unitIdForPos?: string): void {
    if (unitIdForPos) {
      const queue = this.pendingUnitPopups.get(unitIdForPos) ?? [];
      queue.push({ text, cssClass });
      this.pendingUnitPopups.set(unitIdForPos, queue);
      return;
    }
    this.createPopupEntity(text, cssClass, pos);
  }

  private createPopupEntity(text: string, cssClass: string, pos: Vec2): void {
    // Anti-overlap stagger: count nearby active popups
    let nearby = 0;
    for (const p of this.popups) {
      const dx = p.worldPos.x - pos.x;
      const dz = p.worldPos.z - pos.z;
      if (dx * dx + dz * dz < 1.8 && p.age < 0.6) {
        nearby++;
      }
    }

    const el = document.createElement('div');
    el.className = `floating-popup ${cssClass}`;
    el.textContent = text;
    this.layer.appendChild(el);

    const staggerSide = nearby % 2 === 0 ? 1 : -1;
    this.popups.push({
      id: this.nextPopupId++,
      text,
      cssClass,
      worldPos: { ...pos },
      offsetX: nearby === 0 ? 0 : staggerSide * Math.min(28, nearby * 12),
      offsetY: -nearby * 18,
      age: 0,
      duration: 1.05,
      el,
    });
  }

  update(dtRealSeconds: number, snapshot: CombatStateSnapshot, inspirationHighlightAll: boolean): void {
    // Flush queued unit-targeted popups using current unit coordinates
    if (this.pendingUnitPopups.size > 0) {
      for (const [uid, items] of this.pendingUnitPopups.entries()) {
        const unit = snapshot.units.find((u) => u.id === uid);
        if (unit) {
          for (const item of items) {
            this.createPopupEntity(item.text, item.cssClass, unit.pos);
          }
        }
      }
      this.pendingUnitPopups.clear();
    }

    // 1. Update overhead cast callout bubbles with anti-overlap stagger
    const activeIds = new Set<string>();
    const windups = snapshot.activeWindups;

    // Sort left-to-right so stagger stays deterministic
    const projected: Array<{ w: ActiveCastWindup; sx: number; sy: number }> = [];
    for (const w of windups) {
      const unit = snapshot.units.find((u) => u.id === w.unitId);
      const pos = unit ? unit.pos : w.targetPos;
      const scr = this.worldToScreen({ x: pos.x, y: 1.55, z: pos.z });
      if (!scr.visible) continue;
      projected.push({ w, sx: scr.x, sy: scr.y });
    }
    projected.sort((a, b) => a.sx - b.sx);

    const placed: Array<{ x: number; y: number }> = [];
    for (const item of projected) {
      const { w } = item;
      activeIds.add(w.unitId);
      let sx = item.sx;
      let sy = item.sy;

      // Vertical & horizontal stagger against already-placed bubbles
      for (const prev of placed) {
        if (Math.abs(sx - prev.x) < 130 && Math.abs(sy - prev.y) < 34) {
          sy = prev.y - 38;
        }
      }
      sx = Math.min(window.innerWidth - 95, Math.max(95, sx));
      sy = Math.max(66, sy);
      placed.push({ x: sx, y: sy });

      let el = this.bubbleNodes.get(w.unitId);
      if (!el) {
        el = document.createElement('div');
        const isHero = w.team === 'hero';
        el.className = `callout-bubble cat-${w.category}${isHero ? ' hero-clickable' : ''}`;
        if (isHero) {
          el.title = 'Click or press hotkey to veto with DM Inspiration';
          el.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.onVetoHero(w.unitId);
          });
        }
        this.layer.appendChild(el);
        this.bubbleNodes.set(w.unitId, el);
      }

      const pctRemaining = Math.max(0, Math.min(1, 1 - w.elapsedSeconds / Math.max(0.05, w.totalSeconds)));
      const hotkeyBadge =
        w.team === 'hero' && w.slotIndex >= 0
          ? `<span class="callout-hotkey">${w.slotIndex + 1}</span>`
          : w.isLegendary
            ? `<span class="callout-hotkey" style="border-color:#fca5a5;color:#fecaca;">LEGENDARY</span>`
            : '';

      const shortName = w.unitName.split(' ')[0]?.toUpperCase() ?? w.unitName.toUpperCase();
      el.innerHTML = `
        <div class="callout-text">
          <span>${this.escape(shortName)}: ${this.escape(w.actionName)}</span>
          ${hotkeyBadge}
        </div>
        <div class="callout-bar"><div class="callout-bar-fill" style="width:${Math.round(pctRemaining * 100)}%"></div></div>
      `;

      el.style.left = `${Math.round(sx)}px`;
      el.style.top = `${Math.round(sy)}px`;
      if (inspirationHighlightAll && w.team === 'hero') {
        el.style.boxShadow = '0 0 18px rgba(253, 224, 71, 0.95)';
      } else {
        el.style.boxShadow = '';
      }
    }

    for (const [uid, el] of this.bubbleNodes.entries()) {
      if (!activeIds.has(uid)) {
        el.remove();
        this.bubbleNodes.delete(uid);
      }
    }

    // 2. Update floating popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i]!;
      p.age += dtRealSeconds;
      if (p.age >= p.duration) {
        p.el.remove();
        this.popups.splice(i, 1);
        continue;
      }
      const scr = this.worldToScreen({ x: p.worldPos.x, y: 1.15, z: p.worldPos.z });
      if (!scr.visible) {
        p.el.style.display = 'none';
        continue;
      }
      const t = p.age / p.duration;
      const rise = t * 34;
      p.el.style.display = 'block';
      p.el.style.left = `${Math.round(scr.x + p.offsetX)}px`;
      p.el.style.top = `${Math.round(scr.y + p.offsetY - rise)}px`;
      p.el.style.opacity = t > 0.65 ? String(Math.max(0, 1 - (t - 0.65) / 0.35)) : '1';
    }
  }

  private escape(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
