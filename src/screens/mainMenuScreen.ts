import { GAME_TITLE, GAME_VERSION } from '../app/config.ts';
import type { Router, Screen } from '../app/router.ts';
import type { SaveManager, Settings } from '../app/saveManager.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import { hasHeroSpriteSheet } from '../render/spriteSheetLoader.ts';
import {
  ALL_CLASS_IDS,
  setCustomClassNames,
  type AnyClassId,
} from '../sim/characterGen.ts';
import {
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  formatDifficultySummary,
  type DifficultyId,
} from '../sim/difficulty.ts';
import { getHeroPortraitUrl } from '../ui/heroIdentity.ts';
import { applyPaperSurface } from '../ui/paperTheme.ts';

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
  private patchNotesModal: HTMLElement | null = null;
  private nameModal: HTMLElement | null = null;
  private itemBtns: HTMLButtonElement[] = [];
  private items: MenuItemDef[] = [];
  private selectedIndex = 0; // Default highlight on Start Adventure
  private muteBtn: HTMLButtonElement | null = null;
  private fsBtn: HTMLButtonElement | null = null;
  private diffWrap: HTMLElement | null = null;
  private readonly onFsChange = (): void => this.syncFsBtn();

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
    private readonly onStartTutorial?: () => void,
    private readonly onLoadGame?: () => void,
  ) {}

  public enter(_id: ScreenId): void {
    this.sceneManager.setDiorama('courtyard');
    this.audio.startAmbient('fire');
    this.audio.playMusic('music:title');

    const root = document.createElement('div');
    root.className = 'main-menu-wrap main-menu-paper-page paper-surface';
    applyPaperSurface(root);

    const saveSummary = this.saveManager.getRunSaveSummary();

    const sheetCol = document.createElement('div');
    sheetCol.className = 'title-paper-column';

    const crest = document.createElement('div');
    crest.className = 'title-paper-header';
    crest.innerHTML = `<h1 class="menu-game-title pencil-heading">${GAME_TITLE}</h1>`;
    sheetCol.appendChild(crest);

    const diffSection = document.createElement('div');
    diffSection.className = 'menu-diff-section';
    this.diffWrap = document.createElement('div');
    this.diffWrap.className = 'wax-diff-row';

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

    diffSection.append(this.diffWrap);
    sheetCol.appendChild(diffSection);

    const menuBox = document.createElement('nav');
    menuBox.className = 'menu-plaques-col';

    this.items = [
      ...(saveSummary
        ? [
            {
              id: 'load_run',
              label: `Continue Expedition (${saveSummary.gold}G · ${saveSummary.partyCount} Heroes)`,
              tooltip: `Resume your saved Act ${saveSummary.act} expedition.`,
              onSelect: () => this.onLoadGame?.(),
            } satisfies MenuItemDef,
          ]
        : []),
      {
        id: 'new_run',
        label: 'New Adventure (Lvl 3 → 12)',
        tooltip: 'Assemble your Level 3 Starter Party, choose a modest Starting Provision, and embark across Acts 1–3!',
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
        label: 'Interactive Tutorial (5-Node Guide)',
        tooltip: 'Play a short 5-node guided expedition with live tips covering map navigation, ? events, Town waystation, and combat!',
        onSelect: () => {
          if (this.onStartTutorial) {
            this.onStartTutorial();
          } else {
            this.router.goTo('BLESSING_SELECT', { phase: 'start' });
          }
        },
      },
      {
        id: 'compendium',
        label: 'Compendium Folder (Bestiary & Items) [B]',
        tooltip: 'Open the field folio folder to inspect all animated enemies, Act 1–3 Bosses, Rival Classes, and every item & potion.',
        onSelect: () => this.router.goTo('BESTIARY'),
      },
    ];
    this.selectedIndex = 0;

    this.itemBtns = [];
    this.items.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isPrimary = item.id === 'load_run' || (!saveSummary && item.id === 'new_run');
      btn.className = `title-pencil-item ${isPrimary ? 'is-primary' : ''}`;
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
    sheetCol.appendChild(menuBox);

    const utilityRow = document.createElement('div');
    utilityRow.className = 'menu-utility-row';
    const utilDefs: Array<{ label: string; tip: string; onClick: () => void }> = [
      {
        label: 'Class Names',
        tip: 'Customize saved default names for all 12 hero classes.',
        onClick: () => this.showClassNamesModal(),
      },
      {
        label: 'Patch Notes',
        tip: 'Review Milestone updates and balance changes.',
        onClick: () => this.showPatchNotes(),
      },
      {
        label: 'Settings',
        tip: 'Adjust audio, speed, and display settings.',
        onClick: () => this.router.openOverlay('SETTINGS_MODAL'),
      },
      {
        label: 'Credits',
        tip: 'Chronicle credits and rules attribution.',
        onClick: () => this.showCredits(),
      },
    ];
    for (const u of utilDefs) {
      const ub = document.createElement('button');
      ub.type = 'button';
      ub.className = 'paper-action-link menu-util-btn';
      ub.textContent = u.label;
      ub.dataset.tip = u.tip;
      ub.addEventListener('click', () => {
        ub.blur();
        this.audio.play('confirm');
        u.onClick();
      });
      utilityRow.appendChild(ub);
    }
    sheetCol.appendChild(utilityRow);
    root.appendChild(sheetCol);

    const footer = document.createElement('div');
    footer.className = 'menu-footer-paper';

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'paper-action-link';
    this.muteBtn.addEventListener('click', () => {
      this.muteBtn?.blur();
      const s = this.getSettings();
      s.audio.muted = !s.audio.muted;
      this.applySettings(s);
      this.saveManager.saveSettings(s);
      this.syncMuteBtn();
    });

    this.fsBtn = document.createElement('button');
    this.fsBtn.type = 'button';
    this.fsBtn.className = 'paper-action-link';
    this.fsBtn.addEventListener('click', () => {
      this.fsBtn?.blur();
      this.audio.play('blip');
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        void document.exitFullscreen?.().catch(() => {});
      }
    });

    footer.append(this.muteBtn, this.fsBtn);
    root.appendChild(footer);

    this.uiRoot.appendChild(root);
    this.root = root;
    this.selectedIndex = 0;
    this.syncSelection();
    this.syncMuteBtn();
    this.syncFsBtn();
    this.syncDifficultySeals();
    document.addEventListener('fullscreenchange', this.onFsChange);
  }

  public syncDifficultySeals(): void {
    const d = this.getSettings().gameplay.difficulty;
    this.diffWrap?.querySelectorAll<HTMLButtonElement>('.wax-diff-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.diff === d);
    });
  }

  private syncMuteBtn(): void {
    if (!this.muteBtn) return;
    const muted = this.getSettings().audio.muted;
    this.muteBtn.textContent = muted ? 'Audio: Muted' : 'Audio: On';
    this.muteBtn.classList.toggle('active', muted);
  }

  private syncFsBtn(): void {
    if (!this.fsBtn) return;
    const isFs = Boolean(document.fullscreenElement);
    this.fsBtn.textContent = isFs ? '⛶ Exit Fullscreen' : '⛶ Fullscreen';
    this.fsBtn.classList.toggle('active', isFs);
  }

  private syncSelection(): void {
    this.itemBtns.forEach((btn, i) => {
      const active = i === this.selectedIndex;
      btn.classList.toggle('selected', active);
      const cur = btn.querySelector('.menu-cursor');
      if (cur) cur.textContent = active ? '✎' : '';
    });
  }

  private showCredits(): void {
    if (this.creditsModal || !this.root) return;
    const backdrop = document.createElement('div');
    backdrop.className = 'center-modal-backdrop';
    const card = document.createElement('div');
    card.className = 'parchment-card parchment';
    applyPaperSurface(card);
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:12px;">
        <h2 class="title-font" style="margin:0;">${GAME_TITLE} — Chronicle Colophon</h2>
        <span class="pencil-meta-note">v${GAME_VERSION}</span>
      </div>
      <p style="line-height:1.65; margin:0 0 12px;">
        <strong>Consulting</strong> — Blake Hembree<br/>
        Built with <strong>TypeScript, Vite &amp; Three.js</strong>.<br/>
        Tabletop presentation with local deterministic 5e combat AI — zero generative AI.<br/>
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

  private showPatchNotes(): void {
    if (this.patchNotesModal || !this.root) return;
    const backdrop = document.createElement('div');
    backdrop.className = 'center-modal-backdrop';
    const card = document.createElement('div');
    card.className = 'parchment-card parchment patch-notes-card';
    card.style.overflow = 'hidden';
    applyPaperSurface(card);

    const pages: Array<{ ver: string; subtitle: string; bullets: string[] }> = [
      {
        ver: 'Milestone 13 · Shop Balance, Auto-Equip All, Asymmetric Fights & Fullscreen',
        subtitle: 'Outfitter Rebalance, Zero-Scroll & Evil Rival Shading',
        bullets: [
          '<strong>Focused 4 &amp; 4 Shops &amp; First-Town Curve:</strong> Outfitter offers 4 curated gear slots (+ Act Health Potion &amp; Revive) with guaranteed sub-20G early upgrades; Tavern offers 4 contracts; Escalating rerolls.',
          '<strong>Inline Sheets + ⚡ Auto Equip All:</strong> Removed the redundant Items tab from Character Sheets and added one-click ⚡ Auto Equip All using available party pack gear.',
          '<strong>Asymmetric Floor-Scaled Battles &amp; Evil Rivals:</strong> Prefab 2v4 elite duos through 6v4 boss/swarm encounters (1× creature + 5 rats) with Floor Rank scaling and crimson-shaded enemy rivals.',
          '<strong>Device-Scaled Fullscreen &amp; Zero Scrollbars:</strong> Dynamic DPR &amp; UI scale across fullscreen/resizes plus paginated Compendium/Patch Notes with zero scrollbars.',
        ],
      },
      {
        ver: 'Milestone 12 · Animated Bestiary, Bosses & Compendium',
        subtitle: 'Act 1 Bosses, Provisions & Act 2/3 Godly Boons',
        bullets: [
          '<strong>3 Act 1 Bosses &amp; Illustrated Arenas:</strong> Face <em>Khepri-Ra, Tomb Pharaoh</em>, <em>Gnash-Maw, the Rat-King</em>, or <em>Granithax, Crag Stone-Dragon</em>, each in its own dedicated arena.',
          '<strong>100% Animated Enemies &amp; Rival Classes:</strong> Retired procedural cutouts in favor of animated sprite sheets organized into Act 1–3 pools plus opposing Rival Classes.',
          '<strong>Act 1 Provisions &amp; Act 2/3 Boons:</strong> Start Act 1 with balanced Expedition Provisions; unlock Pantheon Godly Boons &amp; Miracles upon advancing to Act 2 &amp; Act 3.',
          '<strong>Compendium Folder ([B]):</strong> Browse every foe, boss, rival class, weakness, and item inside a paginated two-tab Compendium Folder.',
        ],
      },
      {
        ver: 'Earlier Highlights',
        subtitle: 'Core Tactical Combat & D&D 5e Systems',
        bullets: [
          '<strong>Patron God Divine Intervention ([G]):</strong> Trigger a free-action Miracle once per Act in combat after claiming an Act 2/3 Patron Boon.',
          '<strong>Perception Weakness Recognition &amp; 1–10 Resource AI:</strong> Heroes check Perception at battle start to expose vulnerabilities and respect spell-slot conservation vs burst settings.',
          '<strong>Conditional Payoff Weapons &amp; Save/Load:</strong> 18 Act-Break &amp; Elemental Kill payoff items plus automatic checkpoints and manual Save/Continue buttons.',
        ],
      },
    ];

    let pageIdx = 0;
    const renderPage = () => {
      const p = pages[pageIdx];
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px; margin-bottom:8px;">
          <h2 class="title-font" style="margin:0;">Chronicle Patch Notes</h2>
          <span class="pencil-meta-note">v${GAME_VERSION} — ${p.subtitle}</span>
        </div>
        <div class="patch-notes-scroll">
          <div class="pn-entry">
            <h3 class="title-font pn-ver">${p.ver}</h3>
            <ul class="pn-list">${p.bullets.map((b) => `<li>${b}</li>`).join('')}</ul>
          </div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:10px; border-top:1px dashed #000000; padding-top:8px;">
          <div style="display:flex; gap:6px; align-items:center;">
            <button type="button" id="pn-prev" class="retro-btn parchment-btn" ${pageIdx === 0 ? 'disabled' : ''}>◀ Newer</button>
            <span style="font-size:13px; font-weight:700;">Page ${pageIdx + 1} / ${pages.length}</span>
            <button type="button" id="pn-next" class="retro-btn parchment-btn" ${pageIdx >= pages.length - 1 ? 'disabled' : ''}>Older ▶</button>
          </div>
          <button type="button" id="pn-close" class="retro-btn parchment-btn">Close</button>
        </div>
      `;
      card.querySelector('#pn-prev')?.addEventListener('click', () => {
        if (pageIdx > 0) {
          pageIdx--;
          this.audio.play('blip');
          renderPage();
        }
      });
      card.querySelector('#pn-next')?.addEventListener('click', () => {
        if (pageIdx < pages.length - 1) {
          pageIdx++;
          this.audio.play('blip');
          renderPage();
        }
      });
      card.querySelector('#pn-close')?.addEventListener('click', () => this.hidePatchNotes());
    };
    renderPage();

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.hidePatchNotes();
    });
    backdrop.appendChild(card);
    this.root.appendChild(backdrop);
    this.patchNotesModal = backdrop;
  }

  private hidePatchNotes(): void {
    this.patchNotesModal?.remove();
    this.patchNotesModal = null;
  }

  private showClassNamesModal(): void {
    if (!this.root || this.nameModal) return;
    const meta = this.saveManager.loadMeta();
    const saved = meta.customClassNames ?? {};

    const backdrop = document.createElement('div');
    backdrop.className = 'center-modal-backdrop';
    backdrop.style.zIndex = '120';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.hideClassNamesModal();
    });

    const card = document.createElement('div');
    card.className = 'parchment-card parchment paper-surface';
    card.style.maxWidth = '860px';
    card.style.width = '94vw';
    card.style.maxHeight = '90vh';
    card.style.overflow = 'hidden';
    applyPaperSurface(card);

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
        <h2 class="title-font" style="margin:0; font-size:22px;">Class Name Changer</h2>
        <button type="button" class="retro-btn parchment-btn" id="cn-close">Close</button>
      </div>
      <div style="font-size:12.5px; margin-bottom:8px;">
        Set a saved name for any of the 12 classes. Leave blank to roll random fantasy names.
      </div>
      <div id="cn-grid" style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:7px; margin-bottom:10px;"></div>
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; border-top:1.5px solid #000000; padding-top:8px;">
        <button type="button" class="retro-btn parchment-btn" id="cn-reset">Reset All to Random</button>
        <div style="display:flex; gap:8px;">
          <button type="button" class="retro-btn parchment-btn" id="cn-cancel">Cancel</button>
          <button type="button" class="plaque-btn plaque-primary" id="cn-save">Save Class Names</button>
        </div>
      </div>
    `;

    const grid = card.querySelector('#cn-grid')!;
    const inputs = new Map<AnyClassId, HTMLInputElement>();
    for (const cid of ALL_CLASS_IDS) {
      const row = document.createElement('div');
      row.style.cssText =
        'display:flex; align-items:center; gap:8px; padding:6px 8px; border:1.5px solid #000000; border-radius:4px; background:rgba(255,252,246,0.75);';
      const portraitWrap = document.createElement('div');
      portraitWrap.style.cssText = 'width:32px; height:32px; flex:0 0 32px; display:flex; align-items:center; justify-content:center;';
      const img = document.createElement('img');
      img.src = getHeroPortraitUrl(cid);
      img.alt = cid;
      img.style.cssText = `width:32px; height:32px; object-fit:contain; image-rendering:${hasHeroSpriteSheet(cid) ? 'auto' : 'pixelated'};`;
      portraitWrap.appendChild(img);

      const label = document.createElement('label');
      label.style.cssText = 'flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; font-size:12px; font-weight:700;';
      label.textContent = cid.charAt(0).toUpperCase() + cid.slice(1);

      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 28;
      input.placeholder = 'Random Name';
      input.value = saved[cid] ?? '';
      input.style.cssText =
        'width:100%; padding:4px 6px; font-size:13px; border:1.5px solid #000000; border-radius:3px; background:#fffdf8; color:#000000;';
      label.appendChild(input);
      inputs.set(cid, input);

      row.append(portraitWrap, label);
      grid.appendChild(row);
    }

    card.querySelector('#cn-close')?.addEventListener('click', () => this.hideClassNamesModal());
    card.querySelector('#cn-cancel')?.addEventListener('click', () => this.hideClassNamesModal());
    card.querySelector('#cn-reset')?.addEventListener('click', () => {
      this.audio.play('blip');
      for (const inp of inputs.values()) inp.value = '';
    });
    card.querySelector('#cn-save')?.addEventListener('click', () => {
      const nextNames: Record<string, string> = {};
      for (const [cid, inp] of inputs.entries()) {
        const trimmed = inp.value.trim().slice(0, 28);
        if (trimmed.length > 0) nextNames[cid] = trimmed;
      }
      const freshMeta = this.saveManager.loadMeta();
      freshMeta.customClassNames = nextNames;
      this.saveManager.saveMeta(freshMeta);
      setCustomClassNames(nextNames);
      this.audio.play('confirm');
      this.hideClassNamesModal();
    });

    backdrop.appendChild(card);
    this.root.appendChild(backdrop);
    this.nameModal = backdrop;
  }

  private hideClassNamesModal(): void {
    this.nameModal?.remove();
    this.nameModal = null;
  }

  public onKey(e: KeyboardEvent): boolean {
    if (this.nameModal) {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.hideClassNamesModal();
        return true;
      }
      return false;
    }
    if (this.patchNotesModal) {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        this.hidePatchNotes();
        return true;
      }
      return false;
    }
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
    document.removeEventListener('fullscreenchange', this.onFsChange);
    this.hideCredits();
    this.hidePatchNotes();
    this.hideClassNamesModal();
    this.root?.remove();
    this.root = null;
    this.itemBtns = [];
    this.muteBtn = null;
    this.fsBtn = null;
    this.diffWrap = null;
  }
}
