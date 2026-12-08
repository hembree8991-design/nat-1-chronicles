import { GAME_TITLE, GAME_VERSION } from '../app/config';
import type { SettingsState } from '../sim/types';

export interface MainMenuCallbacks {
  onCombatSandbox: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
  onLockedEntry: (label: string) => void;
  onToggleMute: () => void;
  onUiClick: () => void;
}

interface MenuEntry {
  id: string;
  label: string;
  active: boolean;
  tag: string;
}

const MENU_ENTRIES: readonly MenuEntry[] = [
  { id: 'sandbox', label: 'Combat Sandbox', active: true, tag: 'M1 LIVE' },
  { id: 'continue', label: 'Continue Run', active: false, tag: 'COMING IN M2/M3' },
  { id: 'new_run', label: 'New Run', active: false, tag: 'COMING IN M2/M3' },
  { id: 'guild', label: "Adventurer's Guild", active: false, tag: 'COMING IN M2/M3' },
  { id: 'bestiary', label: 'Bestiary', active: false, tag: 'COMING IN M2/M3' },
  { id: 'settings', label: 'Settings', active: true, tag: 'AUDIO / SCALE' },
  { id: 'credits', label: 'Credits', active: true, tag: 'INFO' },
];

export class MainMenu {
  private layer: HTMLElement;
  private el: HTMLElement;
  private callbacks: MainMenuCallbacks;
  private muteBtn: HTMLButtonElement | null = null;

  constructor(screenLayer: HTMLElement, callbacks: MainMenuCallbacks) {
    this.layer = screenLayer;
    this.callbacks = callbacks;
    this.el = document.createElement('div');
    this.el.className = 'main-menu-screen';
    this.el.style.display = 'none';
    this.layer.appendChild(this.el);
  }

  setVisible(visible: boolean, settings: SettingsState): void {
    this.el.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.render(settings);
    }
  }

  updateMute(muted: boolean): void {
    if (this.muteBtn) {
      this.muteBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
    }
  }

  private render(settings: SettingsState): void {
    const itemsHtml = MENU_ENTRIES.map(
      (entry, idx) => `
      <button
        type="button"
        class="menu-item ${entry.active ? '' : 'locked'} ${idx === 0 ? 'focused' : ''}"
        data-menu-id="${entry.id}"
      >
        <span class="gauntlet">☞</span>
        <span>${entry.label}</span>
        <span class="menu-item-tag ${entry.active ? 'active-tag' : ''}">${entry.tag}</span>
      </button>
    `,
    ).join('');

    this.el.innerHTML = `
      <div class="main-menu-header">
        <div class="main-menu-title-wrap">
          <div class="d20-crest" aria-hidden="true">
            <svg viewBox="0 0 64 64" width="100%" height="100%">
              <polygon points="32,4 58,19 58,45 32,60 6,45 6,19" fill="#18274c" stroke="#ffd97d" stroke-width="3" />
              <polygon points="32,4 58,19 32,33 6,19" fill="rgba(216,180,106,0.22)" stroke="#d8b46a" stroke-width="1.5" />
              <polygon points="32,33 58,45 32,60 6,45" fill="rgba(16,26,52,0.5)" stroke="#d8b46a" stroke-width="1.5" />
              <text x="32" y="38" text-anchor="middle" fill="#ffd97d" font-size="16" font-weight="bold" font-family="monospace">20</text>
            </svg>
          </div>
          <div>
            <h1 class="main-menu-title">${GAME_TITLE}</h1>
            <p class="main-menu-subtitle">HD-2D Tabletop 5e Tactical Autobattler</p>
          </div>
        </div>
      </div>

      <div class="main-menu-body">
        <nav class="rpg-panel main-menu-cmd" aria-label="Main Menu">
          ${itemsHtml}
        </nav>

        <div class="rpg-panel-soft main-menu-footer">
          <span class="font-mono" style="font-size:11px;color:#cbd5e1;">v${GAME_VERSION}</span>
          <button type="button" class="rpg-btn" data-menu-mute="1">
            ${settings.muted ? '🔇 Muted' : '🔊 Sound'}
          </button>
        </div>
      </div>
    `;

    this.muteBtn = this.el.querySelector('[data-menu-mute]') as HTMLButtonElement | null;
    this.muteBtn?.addEventListener('click', () => {
      this.callbacks.onToggleMute();
    });

    this.el.querySelectorAll<HTMLButtonElement>('[data-menu-id]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        this.el.querySelectorAll('.menu-item').forEach((n) => n.classList.remove('focused'));
        btn.classList.add('focused');
      });
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        const id = btn.dataset.menuId;
        if (id === 'sandbox') {
          this.callbacks.onCombatSandbox();
        } else if (id === 'settings') {
          this.callbacks.onOpenSettings();
        } else if (id === 'credits') {
          this.callbacks.onOpenCredits();
        } else {
          const entry = MENU_ENTRIES.find((e) => e.id === id);
          this.callbacks.onLockedEntry(entry?.label ?? 'Mode');
        }
      });
    });
  }
}
