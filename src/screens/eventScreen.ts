import { ACT1_EVENTS, ACT1_EVENTS_BY_ID, type DungeonEventDef } from '../data/events.ts';
import type { Router, Screen } from '../app/router.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import { SeededRng } from '../sim/dice.ts';
import { completeMapNode, type RunState } from '../sim/economy.ts';
import {
  resolveDungeonEventChoice,
  type EventResolutionResult,
} from '../sim/eventResolver.ts';
import type { ToastUI } from '../ui/toast.ts';
import { TopBarUI } from '../ui/topBar.ts';

export class EventScreen implements Screen {
  private root: HTMLElement | null = null;
  private topBar: TopBarUI | null = null;
  private eventDef: DungeonEventDef = ACT1_EVENTS[0];
  private nodeId: string | null = null;
  private rng = new SeededRng(Date.now());
  private resolution: EventResolutionResult | null = null;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly sceneManager: SceneManager,
    private readonly audio: IAudioManager,
    private readonly toast: ToastUI,
    private readonly getRunState: () => RunState,
  ) {}

  public enter(_id: ScreenId, params?: Record<string, unknown>): void {
    const run = this.getRunState();
    const evId = typeof params?.eventId === 'string' ? params.eventId : ACT1_EVENTS[0].id;
    this.nodeId = typeof params?.nodeId === 'string' ? params.nodeId : run.activeNodeId;
    this.eventDef = ACT1_EVENTS_BY_ID[evId] ?? ACT1_EVENTS[0];
    this.rng = new SeededRng(run.seed + run.actMap.visitedNodeIds.length * 193 + evId.length * 41);
    this.resolution = null;

    this.sceneManager.setDiorama('courtyard');
    this.audio.startAmbient('fire');
    this.audio.playMusic('music:event');
    this.audio.play('event');

    this.topBar = new TopBarUI(this.uiRoot, this.toast, {
      onMenu: () => this.router.openOverlay('PAUSE_MODAL'),
      onOpenRoster: () => this.router.openOverlay('ROSTER_DRAWER'),
    });

    this.root = document.createElement('div');
    this.root.className = 'fantasy-scene-screen';
    this.uiRoot.appendChild(this.root);
    this.render();
  }

  private render(): void {
    if (!this.root) return;
    const run = this.getRunState();
    this.topBar?.syncRun(run, false, true, `Event · ${this.eventDef.title}`);

    this.root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'event-shell fantasy-wood-frame';

    const artPanel = document.createElement('div');
    artPanel.className = 'event-art-col';
    artPanel.innerHTML = `
      <div class="event-art-frame" style="background-image: linear-gradient(180deg, rgba(10,12,24,0.08) 0%, rgba(10,12,24,0.82) 100%), url('${this.eventDef.artPath}');">
        <div class="event-art-footer">
          <span class="wax-seal gold">ADVENTURE MODULE · ACT 1</span>
          <div class="title-font" style="font-size:20px; color:var(--gold-bright); margin-top:4px;">${this.eventDef.title}</div>
          <div style="font-size:11px; color:#d7e0f5;">${this.eventDef.subtitle}</div>
        </div>
      </div>
    `;

    const journal = document.createElement('div');
    journal.className = 'event-journal parchment';
    journal.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #5a3c24; padding-bottom:6px; margin-bottom:10px; gap:8px;">
        <div>
          <span class="ribbon-banner">CHRONICLE LEDGER</span>
          <h2 class="title-font" style="margin:3px 0 0; font-size:18px;">${this.eventDef.title}</h2>
        </div>
        <span class="wax-seal gold">${run.gold} GOLD</span>
      </div>
      <p class="event-prompt-text">${this.eventDef.prompt}</p>
      <div id="ev-body" style="display:flex; flex-direction:column; gap:8px; margin-top:10px;"></div>
    `;

    const body = journal.querySelector('#ev-body')!;

    if (!this.resolution) {
      for (const ch of this.eventDef.choices) {
        const hasAuto = Boolean(
          ch.autoPassBackground &&
            run.activeParty.some((h) => h.alive && h.background === ch.autoPassBackground),
        );
        const canAfford = !ch.costGold || run.gold >= ch.costGold;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'event-choice-btn';
        btn.disabled = !canAfford;

        const tagHtml = ch.checkAbility
          ? hasAuto
            ? `<span class="ev-tag auto">AUTO-PASS (${ch.autoPassBackground!.toUpperCase()})</span>`
            : `<span class="ev-tag check">DC ${ch.dc} ${ch.skillLabel ?? ch.checkAbility.toUpperCase()}</span>`
          : ch.costGold
            ? `<span class="ev-tag cost">${ch.costGold} GOLD</span>`
            : `<span class="ev-tag safe">SAFE</span>`;

        btn.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <strong style="font-size:12.5px; color:#2b180b;">${ch.label}</strong>
            ${tagHtml}
          </div>
          <div style="font-size:10.5px; color:var(--ink-muted); margin-top:3px;">${ch.summary}</div>
        `;
        btn.addEventListener('click', () => {
          const res = resolveDungeonEventChoice(run, this.eventDef, ch, this.rng);
          if (!res.ok) {
            this.toast.show(res.error ?? 'Cannot pick that option.');
            return;
          }
          this.resolution = res;
          this.audio.play(res.passed ? 'nat20' : 'nat1');
          completeMapNode(run, this.nodeId);
          this.render();
        });
        body.appendChild(btn);
      }
    } else {
      const r = this.resolution;
      const rollBox = document.createElement('div');
      rollBox.className = `event-result-box ${r.passed ? 'passed' : 'failed'}`;

      let checkLine = '';
      if (r.autoPassed) {
        checkLine = `<div class="ev-roll-line"><strong>BACKGROUND AUTO-PASS</strong> — ${r.heroName} handled it effortlessly!</div>`;
      } else if (r.roll !== undefined && r.dc !== undefined) {
        const sign = (r.bonus ?? 0) >= 0 ? `+${r.bonus ?? 0}` : `${r.bonus ?? 0}`;
        checkLine = `<div class="ev-roll-line"><strong>${r.skillLabel ?? 'Check'} (${r.heroName}):</strong> d20 (${r.roll}) ${sign} = <strong>${r.total}</strong> vs DC ${r.dc} — <strong>${r.passed ? 'SUCCESS!' : 'FAILED'}</strong></div>`;
      }

      const effectsHtml =
        r.effectsSummary.length > 0
          ? `<div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:6px;">${r.effectsSummary.map((e) => `<span class="ev-effect-chip">${e}</span>`).join('')}</div>`
          : '';

      rollBox.innerHTML = `
        ${checkLine}
        <p style="margin:6px 0 0; font-size:12px; line-height:1.5;">${r.narrative}</p>
        ${effectsHtml}
      `;
      body.appendChild(rollBox);

      const contBtn = document.createElement('button');
      contBtn.type = 'button';
      contBtn.className = 'retro-btn primary';
      contBtn.style.alignSelf = 'flex-end';
      contBtn.style.marginTop = '8px';
      contBtn.textContent = 'Continue on Act 1 Map ▶';
      contBtn.addEventListener('click', () => {
        this.audio.play('confirm');
        this.router.goTo('ACT_MAP');
      });
      body.appendChild(contBtn);
    }

    shell.append(artPanel, journal);
    this.root.appendChild(shell);
  }

  public onKey(): boolean {
    return false;
  }

  public update(): void {}

  public exit(): void {
    this.audio.playMusic('none');
    this.topBar?.dispose();
    this.topBar = null;
    this.root?.remove();
    this.root = null;
  }
}
