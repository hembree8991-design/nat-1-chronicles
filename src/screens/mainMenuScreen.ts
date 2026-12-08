import { GAME_TITLE, GAME_VERSION } from '../app/config.ts';
import type { Router, Screen } from '../app/router.ts';
import type { SaveManager, Settings } from '../app/saveManager.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import {
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  formatDifficultySummary,
  type DifficultyId,
} from '../sim/difficulty.ts';

interface MenuItemDef {
  id: string;
  label: string;
  disabled?: boolean;
  tooltip?: string;
  onSelect: () => void;
}

export class MainMenuScreen implements Screen {
  private root: HTMLElement | null = null;
  private creditsModal: HTMLElement | null = null;
  private itemBtns: HTMLButtonElement[] = [];
  private items: MenuItemDef[] = [];
  private selectedIndex = 1; // Default highlight on New Run
  private muteBtn: HTMLButtonElement | null = null;
  private diffWrap: HTMLElement | null = null;
  private diffNote: HTMLElement | null = null;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly sceneManager: SceneManager,
    private readonly audio: IAudioManager,
    private readonly saveManager: SaveManager,
    private readonly getSettings: () => Settings,
    private readonly applySettings: (s: Settings) => void,
    private readonly onSelectDifficulty?: (d: DifficultyId) => void,
    private readonly onStartAdventure?: () => void,
    private readonly onStartEndless?: () => void,
    private readonly onStartTutorial?: () => void,
  ) {}

  public enter(_id: ScreenId): void {
    this.sceneManager.setDiorama('courtyard');
    this.audio.startAmbient('fire');
    this.audio.playMusic('music:title');

    const root = document.createElement('div');
    root.className = 'main-menu-wrap main-menu-tabletop';
    root.style.backgroundImage = `radial-gradient(ellipse at 50% 42%, rgba(12, 10, 14, 0.16) 0%, rgba(10, 8, 12, 0.72) 100%), url('./assets/art/ui/title_backdrop.png')`;

    const emberLayer = document.createElement('div');
    emberLayer.className = 'title-ember-layer';
    emberLayer.innerHTML = `
      <span class="torch-halo left"></span>
      <span class="torch-halo right"></span>
      <span class="title-ember e1"></span>
      <span class="title-ember e2"></span>
      <span class="title-ember e3"></span>
      <span class="title-ember e4"></span>
      <span class="title-ember e5"></span>
      <span class="title-ember e6"></span>
    `;
    root.appendChild(emberLayer);

    const meta = this.saveManager.loadMeta();
    const bestWave = meta.highestEndlessWave ?? 0;

    const crest = document.createElement('div');
    crest.className = 'title-crest-plaque';
    crest.innerHTML = `
      <div class="ribbon-banner title-ribbon">ACTS I–III · LEVELS 3 → 12 · 12 D&amp;D 5E CLASSES</div>
      <h1 class="menu-game-title title-font">${GAME_TITLE}</h1>
      <div class="crest-divider"><span>❖</span></div>
      <div class="menu-subtitle">HD-2D Tabletop 5e Autobattler · Hands-Off Party AI${bestWave > 0 ? ` · Best Endless Wave: ${bestWave}` : ''}</div>
    `;
    root.appendChild(crest);

    const folio = document.createElement('div');
    folio.className = 'menu-folio parchment';

    const diffSection = document.createElement('div');
    diffSection.className = 'menu-diff-section';
    const diffHdr = document.createElement('div');
    diffHdr.className = 'folio-section-label';
    diffHdr.textContent = 'Expedition Difficulty';
    this.diffWrap = document.createElement('div');
    this.diffWrap.className = 'wax-diff-row';
    this.diffNote = document.createElement('div');
    this.diffNote.className = 'menu-diff-note';

    for (const did of DIFFICULTY_ORDER) {
      const cfg = DIFFICULTIES[did];
      const wb = document.createElement('button');
      wb.type = 'button';
      wb.className = `wax-diff-btn diff-${did}`;
      wb.dataset.diff = did;
      wb.dataset.tip = `${cfg.label}: ${formatDifficultySummary(did)}`;
      wb.textContent = cfg.label;
      wb.addEventListener('click', () => {
        wb.blur();
        this.audio.play('confirm');
        if (this.onSelectDifficulty) {
          this.onSelectDifficulty(did);
        } else {
          const s = this.getSettings();
          s.gameplay.difficulty = did;
          this.applySettings(s);
          this.saveManager.saveSettings(s);
        }
        this.syncDifficultySeals();
      });
      this.diffWrap.appendChild(wb);
    }
    diffSection.append(diffHdr, this.diffWrap, this.diffNote);
    folio.appendChild(diffSection);

    const menuBox = document.createElement('nav');
    menuBox.className = 'menu-plaques-col';

    this.items = [
      {
        id: 'new_run',
        label: 'Start Adventure (Lvl 3 → 12)',
        tooltip: 'Spawn your procedural Level 3 Starter Party, claim a Starting Godly Boon, and embark across Acts 1–3!',
        onSelect: () => {
          if (this.onStartAdventure) {
            this.onStartAdventure();
          } else {
            this.router.goTo('BLESSING_SELECT', { phase: 'start' });
          }
        },
      },
      {
        id: 'tutorial',
        label: 'Tutorial (Guided Run · 1 of Every Node)',
        tooltip: 'Play a short 5-node guided expedition (Skirmish, ? Event, Town Hub, Elite & Act Boss) with highlighted mechanics tips on every screen!',
        onSelect: () => {
          if (this.onStartTutorial) {
            this.onStartTutorial();
          } else {
            this.router.goTo('BLESSING_SELECT', { phase: 'start' });
          }
        },
      },
      {
        id: 'endless',
        label: `Endless Wave Simulator (Lvl 12)${bestWave > 0 ? ` · Best W${bestWave}` : ''}`,
        tooltip: 'Draft a fresh Level 12 party and fight endlessly escalating waves (+12% HP / +8% Dmg per wave)!',
        onSelect: () => {
          if (this.onStartEndless) {
            this.onStartEndless();
          } else {
            this.router.goTo('STAGING', { endless: true });
          }
        },
      },
      {
        id: 'tavern_draft',
        label: 'Custom Tavern Draft',
        onSelect: () => this.router.goTo('TAVERN_DRAFT'),
      },
      {
        id: 'sandbox',
        label: 'Combat Sandbox',
        onSelect: () => this.router.goTo('STAGING', { sandbox: true }),
      },
      {
        id: 'settings',
        label: 'Settings',
        onSelect: () => this.router.openOverlay('SETTINGS_MODAL'),
      },
      {
        id: 'credits',
        label: 'Credits',
        onSelect: () => this.showCredits(),
      },
    ];
    this.selectedIndex = 0;

    this.itemBtns = [];
    this.items.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `plaque-btn menu-item ${item.id === 'new_run' ? 'plaque-primary' : ''}`;
      btn.disabled = Boolean(item.disabled);
      if (item.tooltip) btn.dataset.tip = item.tooltip;

      const cursor = document.createElement('span');
      cursor.className = 'menu-cursor';
      cursor.textContent = '';

      const lbl = document.createElement('span');
      lbl.className = 'plaque-label';
      lbl.textContent = item.label;

      btn.append(cursor, lbl);

      btn.addEventListener('mouseenter', () => {
        if (!item.disabled && this.selectedIndex !== idx) {
          this.selectedIndex = idx;
          this.audio.play('blip');
          this.syncSelection();
        }
      });
      btn.addEventListener('click', () => {
        if (item.disabled) return;
        btn.blur();
        this.audio.play('confirm');
        item.onSelect();
      });

      menuBox.appendChild(btn);
      this.itemBtns.push(btn);
    });
    folio.appendChild(menuBox);
    root.appendChild(folio);

    // Bottom-right Version + Audio Seal
    const footer = document.createElement('div');
    footer.className = 'menu-footer parchment';
    const ver = document.createElement('span');
    ver.className = 'wax-seal gold';
    ver.textContent = `v${GAME_VERSION}`;

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'retro-btn parchment-btn';
    this.muteBtn.addEventListener('click', () => {
      this.muteBtn?.blur();
      const s = this.getSettings();
      s.audio.muted = !s.audio.muted;
      this.applySettings(s);
      this.saveManager.saveSettings(s);
      this.syncMuteBtn();
    });

    footer.append(ver, this.muteBtn);
    root.appendChild(footer);

    this.uiRoot.appendChild(root);
    this.root = root;
    this.selectedIndex = 1;
    this.syncSelection();
    this.syncMuteBtn();
    this.syncDifficultySeals();
  }

  public syncDifficultySeals(): void {
    const d = this.getSettings().gameplay.difficulty;
    const cfg = DIFFICULTIES[d];
    this.diffWrap?.querySelectorAll<HTMLButtonElement>('.wax-diff-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.diff === d);
    });
    if (this.diffNote) {
      this.diffNote.textContent = `${cfg.tagline} — ${formatDifficultySummary(d)}`;
    }
  }

  private syncMuteBtn(): void {
    if (!this.muteBtn) return;
    const muted = this.getSettings().audio.muted;
    this.muteBtn.textContent = muted ? 'AUDIO: MUTED' : 'AUDIO: ON';
    this.muteBtn.classList.toggle('active', muted);
  }

  private syncSelection(): void {
    this.itemBtns.forEach((btn, i) => {
      const active = i === this.selectedIndex;
      btn.classList.toggle('selected', active);
      const cur = btn.querySelector('.menu-cursor');
      if (cur) cur.textContent = active ? '✦' : '';
    });
  }

  private showCredits(): void {
    if (this.creditsModal || !this.root) return;
    const backdrop = document.createElement('div');
    backdrop.className = 'center-modal-backdrop';
    const card = document.createElement('div');
    card.className = 'parchment-card parchment';
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #5a3c24; padding-bottom:6px; margin-bottom:10px;">
        <h2 class="title-font" style="margin:0;">${GAME_TITLE} — Chronicle Colophon</h2>
        <span class="wax-seal gold">v${GAME_VERSION}</span>
      </div>
      <p style="line-height:1.6;">
        Built with <strong>TypeScript, Vite &amp; Three.js</strong>.<br/>
        HD-2D Tabletop presentation with local deterministic 5e combat AI — zero generative AI.<br/>
        Rules adapted from the <strong>D&amp;D 5e SRD (CC-BY-4.0)</strong>.
      </p>
      <div style="display:flex; justify-content:flex-end; margin-top:12px;">
        <button type="button" id="cred-back" class="retro-btn parchment-btn">Close</button>
      </div>
    `;
    card.querySelector('#cred-back')?.addEventListener('click', () => this.hideCredits());
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.hideCredits();
    });
    backdrop.appendChild(card);
    this.root.appendChild(backdrop);
    this.creditsModal = backdrop;
  }

  private hideCredits(): void {
    this.creditsModal?.remove();
    this.creditsModal = null;
  }

  public onKey(e: KeyboardEvent): boolean {
    if (this.creditsModal) {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        this.hideCredits();
        return true;
      }
      return false;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      do {
        this.selectedIndex = (this.selectedIndex + 1) % this.items.length;
      } while (this.items[this.selectedIndex].disabled);
      this.audio.play('blip');
      this.syncSelection();
      return true;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      do {
        this.selectedIndex = (this.selectedIndex - 1 + this.items.length) % this.items.length;
      } while (this.items[this.selectedIndex].disabled);
      this.audio.play('blip');
      this.syncSelection();
      return true;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const item = this.items[this.selectedIndex];
      if (item && !item.disabled) {
        this.audio.play('confirm');
        item.onSelect();
      }
      return true;
    }
    return false;
  }

  public update(): void {
    this.syncMuteBtn();
    this.syncDifficultySeals();
  }

  public exit(): void {
    this.hideCredits();
    this.root?.remove();
    this.root = null;
    this.itemBtns = [];
    this.muteBtn = null;
    this.diffWrap = null;
    this.diffNote = null;
  }
}
