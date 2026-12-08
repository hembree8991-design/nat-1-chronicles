import {
  PATRON_PROFILES,
  pickBlessingChoices,
  pickPatronAscensionChoices,
  type BlessingDef,
} from '../data/blessings.ts';
import type { Router, Screen } from '../app/router.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import { SeededRng } from '../sim/dice.ts';
import { advanceToNextAct, grantBlessing, type RunState } from '../sim/economy.ts';
import type { ToastUI } from '../ui/toast.ts';
import { TopBarUI } from '../ui/topBar.ts';

export class BlessingScreen implements Screen {
  private root: HTMLElement | null = null;
  private topBar: TopBarUI | null = null;
  private phase: 'start' | 'post_act' | 'endless_pit' = 'start';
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
    this.phase =
      params?.phase === 'endless_pit'
        ? 'endless_pit'
        : params?.phase === 'post_act'
          ? 'post_act'
          : 'start';
    const rng = new SeededRng(
      run.seed + (this.phase === 'post_act' ? 9187 * run.act : this.phase === 'endless_pit' ? (run.endless?.wave ?? 1) * 613 : 313),
    );
    if (this.phase === 'post_act' && run.selectedPatronId) {
      this.choices = pickPatronAscensionChoices(rng, run.selectedPatronId, run.blessings);
    } else {
      this.choices = pickBlessingChoices(rng, run.blessings, 3);
    }

    this.sceneManager.setDiorama('courtyard');
    this.audio.startAmbient('fire');
    this.audio.playMusic(this.phase === 'start' ? 'music:camp_town' : 'music:npc');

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
    const isPost = this.phase === 'post_act';
    const isEndless = this.phase === 'endless_pit';
    const patronProfile = run.selectedPatronId ? PATRON_PROFILES[run.selectedPatronId] : null;
    this.topBar?.syncRun(
      run,
      false,
      true,
      isEndless
        ? `Endless Wave ${run.endless?.wave ?? 1} · Astral Boon`
        : isPost && patronProfile
          ? `Act ${run.act} Conquered · ${patronProfile.name} Ascension`
          : isPost
            ? `Act ${run.act} Conquered · Patron Visitation`
            : 'God / Patron Visitation · Starting Boon',
    );

    const heading = isEndless
      ? `Endless Pit Stop — Claim an Astral Boon`
      : isPost && patronProfile
        ? `${patronProfile.name} Returns — Claim a Patron Ascension Blessing`
        : isPost
          ? `Act ${run.act} Conquered — Claim a New Godly Boon`
          : 'God & Dark-God Visitation — Swear Your Starting Boon';
    const subtext = isEndless
      ? 'Choose one rule-bending Godly Boon or Sacrificial Dark-God Pact to fuel your escalating Endless run.'
      : isPost && patronProfile
        ? run.act < 3
          ? `Your bound Patron, <strong>${patronProfile.name}</strong> (${patronProfile.domain}), descends after your Act ${run.act} Boss triumph. Choose an Ascension Blessing before marching into Act ${run.act + 1}.`
          : `<strong>${patronProfile.name}</strong> crowns your Level 12 champions! Claim your final Patron Ascension before sealing your Chronicle and unlocking Endless Wave Mode.`
        : isPost
          ? run.act < 3
            ? `Your Level ${run.activeParty[0]?.level ?? 6} champions press onward into Act ${run.act + 1}. Choose a Godly Boon or risk a Sacrificial Pact.`
            : 'The Obsidian Arch-Warlord has fallen! Claim your final Boon and seal your Level 12 Chronicle (unlocking Endless Mode!).'
          : 'Your Level 3 Starter Party stands before the shrine. Your chosen Patron will remain bound to your party across all 3 Acts, returning after every Act Boss with Ascension Blessings.';

    this.root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'blessing-shell altar-shell';
    shell.innerHTML = `
      <div class="altar-banner parchment">
        <div style="display:flex; flex-direction:column; align-items:center; text-align:center; gap:4px;">
          <div class="ribbon-banner">${isEndless ? 'ENDLESS BOON DRAFT' : isPost && patronProfile ? `${patronProfile.sigil} ${patronProfile.name.toUpperCase()} · ACT ${run.act} ASCENSION` : isPost ? `ACT ${run.act} VICTORY VISITATION` : 'GOD / PATRON VISITATION'}</div>
          <h1 class="title-font" style="margin:2px 0; font-size:22px;">${heading}</h1>
          <p style="margin:0; font-size:11.5px; color:var(--ink-muted); max-width:760px;">${subtext}</p>
        </div>
      </div>
      <div class="blessing-cards-row" id="bless-cards"></div>
    `;

    const row = shell.querySelector('#bless-cards')!;
    for (const b of this.choices) {
      const card = document.createElement('div');
      card.className = `tarot-boon-card parchment ${b.sacrificial ? 'sacrificial-pact-card' : ''}`;
      card.style.setProperty('--boon-accent', b.accent);

      const sealClass = b.sacrificial ? 'wax-seal crimson cracked-seal' : 'wax-seal gold';
      const bodyHtml = b.sacrificial
        ? `
          <div class="pact-boon-block">
            <div class="pact-label-gold">✦ ${isPost ? 'PATRON ASCENSION' : 'BOON'}</div>
            <div>${b.boonText}</div>
          </div>
          <div class="pact-price-block">
            <div class="pact-label-crimson">🩸 PRICE</div>
            <div>${b.priceText ?? ''}</div>
          </div>
        `
        : `
          <div class="tarot-stat-callout">
            <div class="pact-label-gold" style="margin-bottom:3px;">✦ ${isPost ? 'PATRON ASCENSION BLESSING' : 'GODLY BOON'}</div>
            ${b.boonText}
          </div>
        `;

      card.innerHTML = `
        <div class="tarot-top-trim">
          <span class="${sealClass}">${b.sacrificial ? 'CRACKED SEAL · ' : ''}${b.domain}</span>
        </div>
        <div class="tarot-sigil-medallion" style="border-color:${b.accent}; color:${b.accent};">
          <span>${b.sigil}</span>
        </div>
        <div class="tarot-patron-label">${b.patron}</div>
        <h3 class="title-font tarot-boon-name">${b.name}</h3>
        ${bodyHtml}
        <div class="blessing-lore">“${b.lore}”</div>
        <button type="button" class="plaque-btn ${b.sacrificial ? 'plaque-crimson' : 'plaque-primary'}" style="width:100%; margin-top:auto; justify-content:center;">
          ${b.sacrificial ? `Seal Dark Pact (${b.domain})` : isPost ? `Accept Ascension (${b.domain})` : `Swear ${b.domain} Oath`}
        </button>
      `;

      card.querySelector('button')?.addEventListener('click', () => {
        const rng = new SeededRng(run.seed + run.blessings.length * 101 + 7);
        grantBlessing(run, b.id, rng);
        this.audio.play('nat20');
        this.toast.show(`${b.sacrificial ? 'Dark Pact sealed:' : isPost ? 'Patron Ascension claimed:' : 'Blessed by'} ${b.name}!`);
        if (this.phase === 'endless_pit') {
          this.router.goTo('CAMPFIRE', { endlessPit: true });
        } else if (this.phase === 'post_act') {
          if (run.act < 3) {
            advanceToNextAct(run);
            this.toast.show(`Entered Act ${run.act}! Prepare for tougher foes & higher levels.`);
            this.router.goTo('ACT_MAP');
          } else {
            this.router.goTo('RUN_SUMMARY', { victory: true });
          }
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
    this.topBar?.dispose();
    this.topBar = null;
    this.root?.remove();
    this.root = null;
  }
}
