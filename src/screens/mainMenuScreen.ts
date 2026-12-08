import { GAME_TITLE, GAME_VERSION } from '../app/config.ts';
import type { Router } from '../app/router.ts';
import type { SaveManager, Settings } from '../app/saveManager.ts';
import type { Screen } from '../app/router.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import { DIFFICULTIES, formatDifficultySummary } from '../sim/difficulty.ts';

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
  private diffBadge: HTMLElement | null = null;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly sceneManager: SceneManager,
    private readonly audio: IAudioManager,
    private readonly saveManager: SaveManager,
    private readonly getSettings: () => Settings,
    private readonly applySettings: (s: Settings) => void,
  ) {}

  public enter(_id: ScreenId): void {
    this.sceneManager.setDiorama('courtyard');
    this.audio.startAmbient('fire');
    this.audio.playMusic('title');

    const root = document.createElement('div');
    root.className = 'main-menu-wrap';

    // Title Block with Fantasy Key Art Medallion
    const titleBlock = document.createElement('div');
    titleBlock.className = 'menu-title-block menu-title-framed';
    titleBlock.style.backgroundImage = `linear-gradient(180deg, rgba(13,18,38,0.28) 0%, rgba(13,18,38,0.88) 100%), url('./assets/art/title_keyart.png')`;
    const h1 = document.createElement('h1');
    h1.className = 'menu-game-title title-font';
    h1.textContent = GAME_TITLE;
    const sub = document.createElement('div');
    sub.className = 'menu-subtitle';
    sub.textContent = 'Act 1 Demo · HD-2D 5e Autobattler · Hands-Off Tabletop Brain AI';
    titleBlock.append(h1, sub);
    root.appendChild(titleBlock);

    // Menu Box
    const menuBox = document.createElement('nav');
    menuBox.className = 'menu-box retro-panel';

    const hasSave = this.saveManager.hasRunSave();
    this.items = [
      {
        id: 'continue',
        label: 'Continue Run',
        disabled: !hasSave,
        tooltip: 'No saved run — campaign saves arrive in Milestone 4',
        onSelect: () => this.router.goTo('ACT_MAP'),
      },
      {
        id: 'new_run',
        label: 'New Run',
        onSelect: () => this.router.goTo('TAVERN_DRAFT'),
      },
      {
        id: 'sandbox',
        label: 'Combat Sandbox',
        onSelect: () => this.router.goTo('STAGING', { sandbox: true }),
      },
      {
        id: 'guild',
        label: "Adventurer's Guild",
        onSelect: () => this.router.goTo('GUILD_HUB'),
      },
      {
        id: 'bestiary',
        label: 'Bestiary',
        onSelect: () => this.router.goTo('BESTIARY'),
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

    this.itemBtns = [];
    this.diffBadge = null;
    this.items.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.className = 'menu-item';
      btn.disabled = Boolean(item.disabled);
      if (item.tooltip) btn.dataset.tip = item.tooltip;

      const cursor = document.createElement('span');
      cursor.className = 'menu-cursor';
      cursor.textContent = '';

      const lbl = document.createElement('span');
      lbl.textContent = item.label;

      btn.append(cursor, lbl);

      if (item.id === 'new_run') {
        const badge = document.createElement('span');
        badge.className = 'badge-pill menu-diff-badge';
        btn.appendChild(badge);
        this.diffBadge = badge;
      }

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
    root.appendChild(menuBox);

    // Bottom-right Version + Mute
    const footer = document.createElement('div');
    footer.className = 'menu-footer retro-panel';
    const ver = document.createElement('span');
    ver.style.fontSize = '10px';
    ver.textContent = `v${GAME_VERSION}`;

    this.muteBtn = document.createElement('button');
    this.muteBtn.className = 'retro-btn';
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
    this.syncDifficultyBadge();
  }

  private syncDifficultyBadge(): void {
    if (!this.diffBadge) return;
    const d = this.getSettings().gameplay.difficulty;
    const cfg = DIFFICULTIES[d];
    this.diffBadge.textContent = cfg.shortLabel;
    this.diffBadge.className = `badge-pill menu-diff-badge diff-pill diff-${d}`;
    this.diffBadge.dataset.tip = `${cfg.label} Mode: ${formatDifficultySummary(d)}`;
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
      if (cur) cur.textContent = active ? '▶' : '';
    });
  }

  private showCredits(): void {
    if (this.creditsModal || !this.root) return;
    const backdrop = document.createElement('div');
    backdrop.className = 'center-modal-backdrop';
    const card = document.createElement('div');
    card.className = 'parchment-card parchment';
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <h2 class="title-font">${GAME_TITLE} — Credits</h2>
        <span class="wax-seal">v${GAME_VERSION}</span>
      </div>
      <p style="line-height:1.55;">
        Prototype built with <strong>TypeScript, Vite &amp; Three.js</strong>.<br/>
        All pixel art &amp; audio procedurally generated at runtime. No generative AI.<br/>
        Rules adapted from the <strong>D&amp;D 5e SRD (CC-BY-4.0)</strong>.
      </p>
      <div style="display:flex; justify-content:flex-end; margin-top:12px;">
        <button type="button" id="cred-back" class="retro-btn parchment-btn">Back</button>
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
    this.syncDifficultyBadge();
  }

  public exit(): void {
    this.audio.playMusic('none');
    this.hideCredits();
    this.root?.remove();
    this.root = null;
    this.itemBtns = [];
    this.muteBtn = null;
    this.diffBadge = null;
  }
}
