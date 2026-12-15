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
  private diffWrap: HTMLElement | null = null;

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
    private readonly onLoadGame?: () => void,
  ) {}

  public enter(_id: ScreenId): void {
    this.sceneManager.setDiorama('courtyard');
    this.audio.startAmbient('fire');
    this.audio.playMusic('music:title');

    const root = document.createElement('div');
    root.className = 'main-menu-wrap main-menu-paper-page paper-surface';
    applyPaperSurface(root);

    const meta = this.saveManager.loadMeta();
    const bestWave = meta.highestEndlessWave ?? 0;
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
              label: `Load Game (${saveSummary.mode} · ${saveSummary.gold}G · ${saveSummary.partyCount} Heroes)`,
              tooltip: `Resume your saved expedition under ${saveSummary.patronName}.`,
              onSelect: () => this.onLoadGame?.(),
            } satisfies MenuItemDef,
          ]
        : []),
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
        id: 'sprite_tester',
        label: 'Sprite Sheet Tester (All Classes)',
        tooltip: 'Preview all sliced hero class sprite sheets & weapon variants, trim frames, tune FPS & test walking live in the 3D arena.',
        onSelect: () => this.router.goTo('SPRITE_TESTER'),
      },
      {
        id: 'class_names',
        label: 'Class Names (Saveable Hero Names)',
        tooltip: 'Customize and save a default name for each of the 12 D&D classes so you never have to keep renaming them!',
        onSelect: () => this.showClassNamesModal(),
      },
      {
        id: 'patch_notes',
        label: 'Patch Notes',
        tooltip: 'Review recent gameplay updates, Patron Divine Intervention details, and balance changes.',
        onSelect: () => this.showPatchNotes(),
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

    footer.append(this.muteBtn);
    root.appendChild(footer);

    this.uiRoot.appendChild(root);
    this.root = root;
    this.selectedIndex = 0;
    this.syncSelection();
    this.syncMuteBtn();
    this.syncDifficultySeals();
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
    applyPaperSurface(card);
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:10px;">
        <h2 class="title-font" style="margin:0;">Chronicle Patch Notes</h2>
        <span class="pencil-meta-note">v${GAME_VERSION} — Patron Miracles &amp; Tactics Update</span>
      </div>
      <div class="patch-notes-scroll">
        <div class="pn-entry">
          <h3 class="title-font pn-ver">Latest Chronicle Update</h3>
          <ul class="pn-list">
            <li><strong>Patron God Divine Intervention ([G]):</strong> You are the Patron God guiding the party! Trigger a free-action Miracle once per Act in auto-combat to shatter enemy windups, unleash patron-themed devastation, and heal/surge your heroes.</li>
            <li><strong>8 New Starting God Blessings (63 Total):</strong> Added <em>Torm</em> (+1 Max HP per victory), <em>Labelas Enoreth</em> (2 Divine Miracles/Act + slot refund), <em>Finder Wyvernspur</em> (weakness branding &amp; timer surge), <em>Shaundakul</em> (flanking/solo Advantage +5 ft speed), <em>Vergadain</em> (+20G, 20% Bank Interest &amp; 15% shop discount), <em>Solonor</em> (Perception &amp; Quarry Advantage), <em>Berronar</em> (adaptive resistance &amp; Elite HP), and <em>Dugmaren</em> (+25% XP &amp; Stun/Break bonus damage).</li>
            <li><strong>Perception Weakness Recognition &amp; Spam:</strong> Characters check Perception vs enemy DCs at combat start to spot vulnerabilities and elemental traits, automatically spamming matching damage attacks and spells.</li>
            <li><strong>1–10 Long Rest Resource Behavior &amp; Pencil Action Weights:</strong> Tune each hero from 1 (cantrips &amp; steel) to 10 (burn slots &amp; skills), keep Aggressive/Balanced/Protective quick-picks separate, or click the <code>✎</code> pencil to customize exact action weights. Removed redundant off-hand frequency bubbles.</li>
            <li><strong>Live Main-Hand Weapon Switching &amp; Shield Off-Hands:</strong> Equipping a bow, crossbow, polearm, or heavy weapon now updates your sprite art, attack range, and AI standoff positioning (fixed Arcane Archer melee-charging with Longbows!). Shields now equip in the Off-Hand slot cleanly alongside 1H weapons.</li>
            <li><strong>Conditional Act-Break &amp; Kill-Trigger Payoffs:</strong> Added 18 conditional-payoff weapons, shields &amp; relics triggered by interrupting enemy windups (<code>ACT BROKEN</code>), hitting weaknesses, or scoring elemental kills (such as double-hitting after a Lightning kill).</li>
            <li><strong>Save Run &amp; Load Game:</strong> Automatic checkpoints plus manual Save buttons in the Top Bar and Pause Menu let you resume expeditions directly from the Title Screen.</li>
            <li><strong>Shop Hover Full Character Sheets &amp; Identity Polish:</strong> Hover hero cards in Tavern, Outfitter, Draft &amp; Recruitment to inspect full stats and learned spells; drag character tabs/cards to reorder; rename anytime via the <code>✎</code> pencil; pixel portraits and classes now appear everywhere; reachable map nodes pulse visually; Act 1–3 Bosses reinforced for Phase 2!</li>
          </ul>
        </div>
      </div>
      <div style="display:flex; justify-content:flex-end; margin-top:12px;">
        <button type="button" id="pn-close" class="retro-btn parchment-btn">Close</button>
      </div>
    `;
    card.querySelector('#pn-close')?.addEventListener('click', () => this.hidePatchNotes());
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
    card.style.maxWidth = '640px';
    card.style.width = '94vw';
    card.style.maxHeight = '86vh';
    card.style.overflowY = 'auto';
    applyPaperSurface(card);

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
        <h2 class="title-font" style="margin:0; font-size:24px;">Class Name Changer</h2>
        <button type="button" class="retro-btn parchment-btn" id="cn-close">Close</button>
      </div>
      <div style="font-size:13px; margin-bottom:10px;">
        Set a saved name for any of the 12 classes. Leave a class blank to keep rolling random fantasy names. Named Legendary Recruits always keep their legendary titles.
      </div>
      <div id="cn-grid" style="display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:8px; margin-bottom:12px;"></div>
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; border-top:1.5px solid #000000; padding-top:10px;">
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
    this.hideCredits();
    this.hidePatchNotes();
    this.hideClassNamesModal();
    this.root?.remove();
    this.root = null;
    this.itemBtns = [];
    this.muteBtn = null;
    this.diffWrap = null;
  }
}
