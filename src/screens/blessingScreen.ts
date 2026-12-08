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
    this.audio.playMusic('tavern');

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
    this.topBar?.syncRun(
      run,
      false,
      true,
      this.phase === 'post_act'
        ? 'Act 1 Cleared · Patron Shrine'
        : 'Sanctuary Shrine · Starting Blessing',
    );

    const isPost = this.phase === 'post_act';
    const heading = isPost
      ? 'Act 1 Conquered — Claim a Patron Blessing'
      : 'The Sanctuary Shrine — Choose Your Starting Blessing';
    const subtext = isPost
      ? 'The Bugbear War-Chief has fallen! Before closing your Act 1 Chronicle, swear a second divine boon for your band.'
      : 'Before marching into the Shattered Borderlands, kneel before an altar and receive a permanent godly boon for this run.';

    this.root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'blessing-shell fantasy-wood-frame';
    shell.innerHTML = `
      <div class="scene-art-hero" style="background-image: linear-gradient(180deg, rgba(10,14,28,0.12) 0%, rgba(10,14,28,0.88) 100%), url('./assets/art/blessing_shrine.jpg');">
        <div class="scene-art-caption">
          <span class="wax-seal">${isPost ? 'ACT 1 BOSS REWARD' : 'STARTING BOON'}</span>
          <h1 class="title-font" style="margin:6px 0 2px; font-size:24px; color:var(--gold-bright);">${heading}</h1>
          <p style="margin:0; font-size:12px; color:var(--ivory); max-width:720px;">${subtext}</p>
        </div>
      </div>
      <div class="blessing-cards-row" id="bless-cards"></div>
    `;

    const row = shell.querySelector('#bless-cards')!;
    for (const b of this.choices) {
      const card = document.createElement('div');
      card.className = 'blessing-card parchment';
      card.style.borderTopColor = b.accent;
      card.innerHTML = `
        <div class="blessing-sigil-ring" style="border-color:${b.accent}; color:${b.accent};">
          <span>${b.sigil}</span>
        </div>
        <div style="font-size:10px; font-weight:700; letter-spacing:0.12em; color:var(--crimson); text-transform:uppercase;">
          ${b.domain} · ${b.patron}
        </div>
        <h3 class="title-font" style="margin:2px 0 4px; font-size:16px; color:#3a1f0d;">${b.name}</h3>
        <div class="blessing-summary">${b.summary}</div>
        <div class="blessing-lore">“${b.lore}”</div>
        <button type="button" class="retro-btn primary" style="width:100%; margin-top:auto;">
          Accept ${b.domain} Blessing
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
