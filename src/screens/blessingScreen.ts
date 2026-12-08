import { pickBlessingChoices, type BlessingDef } from '../data/blessings.ts';
import type { Router, Screen } from '../app/router.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import { SeededRng } from '../sim/dice.ts';
import { grantBlessing, type RunState } from '../sim/economy.ts';
import type { ToastUI } from '../ui/toast.ts';
import { TopBarUI } from '../ui/topBar.ts';

export class BlessingScreen implements Screen {
  private root: HTMLElement | null = null;
  private topBar: TopBarUI | null = null;
  private phase: 'start' | 'post_act' = 'start';
  private choices: BlessingDef[] = [];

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
    this.phase = params?.phase === 'post_act' ? 'post_act' : 'start';
    const rng = new SeededRng(
      run.seed + (this.phase === 'post_act' ? 9187 : 313),
    );
    this.choices = pickBlessingChoices(rng, run.blessings, 3);

    this.sceneManager.setDiorama('courtyard');
    this.audio.startAmbient('fire');
    this.audio.playMusic('music:npc');
    this.audio.play('npc');

    this.topBar = new TopBarUI(this.uiRoot, this.toast, {
      onMenu: () => this.router.openOverlay('PAUSE_MODAL'),
      onOpenRoster: () => this.router.openOverlay('ROSTER_DRAWER'),
    });

    this.root = document.createElement('div');
    this.root.className = 'fantasy-scene-screen altar-backdrop-screen';
    this.root.style.backgroundImage = `radial-gradient(ellipse at 50% 30%, rgba(12, 14, 28, 0.25) 0%, rgba(8, 8, 16, 0.82) 100%), url('./assets/art/ui/altar_visitation.png')`;
    this.uiRoot.appendChild(this.root);
    this.render();
  }

  private render(): void {
    if (!this.root) return;
    const run = this.getRunState();
    this.topBar?.syncRun(
      run,
      false,
      true,
      this.phase === 'post_act'
        ? 'Act 1 Conquered · Astral Altar'
        : 'Patron Visitation · Starting Boon',
    );

    const isPost = this.phase === 'post_act';
    const heading = isPost
      ? 'Act 1 Conquered — Receive a Second Patron Boon'
      : 'Altar Visitation — Swear Your Patron Blessing';
    const subtext = isPost
      ? 'The Bugbear War-Chief has fallen. The astral candles flare anew—claim a second godly boon before sealing your Chronicle.'
      : 'Before entering the Shattered Borderlands, kneel before the candlelit shrine and claim an enduring D&D patron boon.';

    this.root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'blessing-shell altar-shell';
    shell.innerHTML = `
      <div class="altar-banner parchment">
        <div style="display:flex; flex-direction:column; align-items:center; text-align:center; gap:4px;">
          <div class="ribbon-banner">${isPost ? 'POST-BOSS VISITATION' : 'START-OF-RUN GODLY BOON'}</div>
          <h1 class="title-font" style="margin:2px 0; font-size:23px;">${heading}</h1>
          <p style="margin:0; font-size:11.5px; color:var(--ink-muted); max-width:740px;">${subtext}</p>
        </div>
      </div>
      <div class="blessing-cards-row" id="bless-cards"></div>
    `;

    const row = shell.querySelector('#bless-cards')!;
    for (const b of this.choices) {
      const card = document.createElement('div');
      card.className = 'tarot-boon-card parchment';
      card.style.setProperty('--boon-accent', b.accent);
      card.innerHTML = `
        <div class="tarot-top-trim">
          <span class="wax-seal ${b.id === 'blessing_mercy' ? 'emerald' : b.id === 'blessing_fortune' || b.id === 'blessing_arcane' ? 'gold' : 'crimson'}">${b.domain}</span>
        </div>
        <div class="tarot-sigil-medallion" style="border-color:${b.accent}; color:${b.accent};">
          <span>${b.sigil}</span>
        </div>
        <div class="tarot-patron-label">${b.patron}</div>
        <h3 class="title-font tarot-boon-name">${b.name}</h3>
        <div class="tarot-stat-callout">${b.summary}</div>
        <div class="blessing-lore">“${b.lore}”</div>
        <button type="button" class="plaque-btn plaque-primary" style="width:100%; margin-top:auto; justify-content:center;">
          Swear ${b.domain} Oath
        </button>
      `;
      card.querySelector('button')?.addEventListener('click', () => {
        grantBlessing(run, b.id);
        this.audio.play('nat20');
        this.toast.show(`Blessed by ${b.name}!`);
        if (this.phase === 'post_act') {
          this.router.goTo('RUN_SUMMARY', { victory: true });
        } else {
          this.router.goTo('ACT_MAP');
        }
      });
      row.appendChild(card);
    }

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
