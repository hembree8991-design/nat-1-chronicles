import { getEnemyPortraitAssetUrl, hasEnemySpriteSheet } from '../render/enemySpriteLoader.ts';
import { getSpriteSet } from '../render/spriteFactory.ts';
import { getHeroPortraitAssetUrl, hasHeroSpriteSheet } from '../render/spriteSheetLoader.ts';
import type { HeroCharacter } from '../sim/characterGen.ts';
import type { VisualKind } from '../sim/types.ts';

const portraitUrlCache = new Map<VisualKind, string>();

export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getHeroPortraitUrl(visualKind: VisualKind): string {
  const assetUrl = getHeroPortraitAssetUrl(visualKind) ?? getEnemyPortraitAssetUrl(visualKind);
  if (assetUrl) return assetUrl;
  const cached = portraitUrlCache.get(visualKind);
  if (cached) return cached;
  const url = getSpriteSet(visualKind).portrait.toDataURL();
  portraitUrlCache.set(visualKind, url);
  return url;
}

export function createHeroPortraitElement(visualKind: VisualKind, extraClass = ''): HTMLImageElement {
  const img = document.createElement('img');
  img.src = getHeroPortraitUrl(visualKind);
  img.alt = '';
  img.decoding = 'async';
  const modeClass =
    hasHeroSpriteSheet(visualKind) || hasEnemySpriteSheet(visualKind) ? 'hd-portrait' : 'pixelated';
  img.className = [modeClass, extraClass].filter(Boolean).join(' ');
  img.style.width = '100%';
  img.style.height = '100%';
  img.style.display = 'block';
  img.style.objectFit = 'contain';
  return img;
}

export function capitalizeWord(word: string): string {
  return word ? word.charAt(0).toUpperCase() + word.slice(1) : '';
}

export function formatHeroClassLabel(
  hero: Pick<
    HeroCharacter,
    'classId' | 'level' | 'subclassName' | 'secondaryClassId' | 'secondaryClassLevel' | 'primaryClassLevel'
  >,
  includeLevel = false,
): string {
  const mainClass = capitalizeWord(hero.classId);
  if (hero.secondaryClassId && (hero.secondaryClassLevel ?? 0) > 0) {
    const pLvl =
      hero.primaryClassLevel ?? Math.max(1, hero.level - (hero.secondaryClassLevel ?? 0));
    const base = `${mainClass} ${pLvl} / ${capitalizeWord(hero.secondaryClassId)} ${hero.secondaryClassLevel}`;
    return hero.subclassName ? `${base} (${hero.subclassName})` : base;
  }
  const clsText = hero.subclassName ? `${mainClass} · ${hero.subclassName}` : mainClass;
  return includeLevel ? `Lv ${hero.level} ${clsText}` : clsText;
}

export interface HeroBadgeOptions {
  hero?: HeroCharacter;
  name?: string;
  visualKind?: VisualKind;
  classLabel?: string;
  sizePx?: number;
  editableId?: string;
  showLevel?: boolean;
  compact?: boolean;
}

export function renderHeroBadgeHtml(opts: HeroBadgeOptions): string {
  const hero = opts.hero;
  const name = opts.name ?? hero?.name ?? 'Adventurer';
  const visualKind = opts.visualKind ?? hero?.visualKind ?? 'fighter';
  const classLabel =
    opts.classLabel ?? (hero ? formatHeroClassLabel(hero, Boolean(opts.showLevel)) : '');
  const sizePx = opts.sizePx ?? (opts.compact ? 20 : 26);
  const portraitUrl = getHeroPortraitUrl(visualKind);
  const portraitClass =
    hasHeroSpriteSheet(visualKind) || hasEnemySpriteSheet(visualKind) ? 'hd-portrait' : 'pixelated';
  const editId = opts.editableId ?? '';

  return `<span class="hero-identity-chip${opts.compact ? ' is-compact' : ''}">
    <img class="hero-id-portrait ${portraitClass}" src="${portraitUrl}" width="${sizePx}" height="${sizePx}" style="width:${sizePx}px;height:${sizePx}px;" alt="" />
    <span class="hero-id-text">
      <span class="hero-id-name-row">
        <span class="hero-id-name" data-hero-name="${escapeHtml(editId)}">${escapeHtml(name)}</span>${
          editId
            ? `<button type="button" class="rename-pencil-btn" data-rename-hero="${escapeHtml(editId)}" title="Rename Character" aria-label="Rename Character">✎</button>`
            : ''
        }
      </span>${classLabel ? `<span class="hero-id-class">${escapeHtml(classLabel)}</span>` : ''}
    </span>
  </span>`;
}

export function attachDirectRenamePencil(
  pencilBtn: HTMLElement,
  nameEl: HTMLElement,
  hero: HeroCharacter,
  onRenamed: () => void,
): void {
  pencilBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  pencilBtn.addEventListener('mousedown', (e) => e.stopPropagation());
  pencilBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();

    const parent = nameEl.parentElement;
    if (!parent) return;
    if (parent.querySelector('.inline-rename-input')) return;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'inline-rename-input';
    input.value = hero.name;
    input.maxLength = 24;
    input.setAttribute('aria-label', `Rename ${hero.name}`);

    nameEl.style.display = 'none';
    pencilBtn.style.display = 'none';
    parent.insertBefore(input, nameEl);

    let finished = false;
    const finish = (commit: boolean) => {
      if (finished) return;
      finished = true;
      const next = input.value.trim();
      input.remove();
      nameEl.style.display = '';
      pencilBtn.style.display = '';
      if (commit && next && next !== hero.name) {
        hero.name = next;
        nameEl.textContent = next;
        onRenamed();
      }
    };

    input.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    input.addEventListener('mousedown', (ev) => ev.stopPropagation());
    input.addEventListener('click', (ev) => ev.stopPropagation());
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter') {
        ev.preventDefault();
        finish(true);
      } else if (ev.key === 'Escape') {
        ev.preventDefault();
        finish(false);
      }
    });
    input.addEventListener('blur', () => finish(true));

    input.focus();
    input.select();
  });
}

export function wireInlineRenamePencils(
  root: HTMLElement,
  resolveHero: (heroId: string) => HeroCharacter | undefined | null,
  onRenamed: (hero: HeroCharacter) => void,
): void {
  const buttons = root.querySelectorAll<HTMLElement>('[data-rename-hero]');
  buttons.forEach((btn) => {
    const heroId = btn.dataset.renameHero ?? '';
    if (!heroId) return;
    const hero = resolveHero(heroId);
    if (!hero) return;
    const row = btn.parentElement;
    const nameEl =
      row?.querySelector<HTMLElement>('[data-hero-name]') ??
      root.querySelector<HTMLElement>(`[data-hero-name="${CSS.escape(heroId)}"]`);
    if (!nameEl) return;
    attachDirectRenamePencil(btn, nameEl, hero, () => onRenamed(hero));
  });
}
