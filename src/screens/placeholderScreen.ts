import type { Router, Screen } from '../app/router.ts';
import type { SaveManager } from '../app/saveManager.ts';
import { SCREEN_META, type ScreenId } from '../app/stateMachine.ts';
import type { SceneManager } from '../render/sceneManager.ts';

const PLANNED_BULLETS: Partial<Record<ScreenId, string[]>> = {
  RELIC_DRAFT: [
    'Illuminated post-boss stone pedestal presenting 1-of-3 party-wide Boss Relics.',
    'Act Transition Waystation, Boss Treasure Chest, and DM Inspiration refill.',
  ],
  GUILD_HUB: [
    'Meta-progression Guild Hall powered by Guild Renown (zero permanent vertical stat creep).',
    'Unlock additional classes, Subclasses, Magic Items, Boss Relics, Tavern Perks & Ascension Tiers.',
  ],
};

export class PlaceholderScreen implements Screen {
  private root: HTMLElement | null = null;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly sceneManager: SceneManager,
    _saveManager: SaveManager,
  ) {}

  public enter(id: ScreenId): void {
    this.sceneManager.setDiorama('courtyard');
    const meta = SCREEN_META[id];
    const bullets = PLANNED_BULLETS[id] ?? ['Planned feature preview.'];

    const backdrop = document.createElement('div');
    backdrop.className = 'center-modal-backdrop';

    const card = document.createElement('div');
    card.className = 'parchment-card parchment';

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding-bottom:8px; margin-bottom:10px;">
        <div>
          <div class="ribbon-banner">Milestone ${meta.milestone}</div>
          <h2 class="title-font" style="margin:3px 0 0; font-size:26px;">${meta.title}</h2>
        </div>
        <span class="wax-seal">M${meta.milestone}</span>
      </div>
      <ul style="line-height:1.6;">${bullets.map((b) => `<li>${b}</li>`).join('')}</ul>
      <div style="display:flex; justify-content:flex-end; margin-top:12px;">
        <button type="button" id="ph-back" class="plaque-btn">Return</button>
      </div>
    `;

    card.querySelector('#ph-back')?.addEventListener('click', () => this.router.back());
    backdrop.appendChild(card);
    this.uiRoot.appendChild(backdrop);
    this.root = backdrop;
  }

  public onKey(e: KeyboardEvent): boolean {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.router.back();
      return true;
    }
    return false;
  }

  public update(): void {}

  public exit(): void {
    this.root?.remove();
    this.root = null;
  }
}
