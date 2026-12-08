import type { Router, Screen } from '../app/router.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import { getSpriteSet } from '../render/spriteFactory.ts';
import {
  buildHeroAbilities,
  CAMP_FEAT_POOL,
  computeBehaviorBar,
  computeEffectiveSheet,
  getNextLevelXp,
  getPendingLevelUps,
  pruneHeroAbility,
  spendLevelUpFeat,
  spendLevelUpStat,
  type HeroCharacter,
} from '../sim/characterGen.ts';
import { SeededRng } from '../sim/dice.ts';
import {
  completeMapNode,
  performCampAction,
  performCampfireLongRest,
  type CampfireRestReport,
  type RunState,
} from '../sim/economy.ts';
import type { AbilityScore } from '../sim/types.ts';
import type { ToastUI } from '../ui/toast.ts';
import { TopBarUI } from '../ui/topBar.ts';

export class CampfireScreen implements Screen {
  private root: HTMLElement | null = null;
  private topBar: TopBarUI | null = null;
  private nodeId: string | null = null;
  private rested = false;
  private campActionDone = false;
  private campActionLog = '';
  private restReports: CampfireRestReport[] = [];
  private selectedHeroId: string | null = null;
  private rng = new SeededRng(Date.now());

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
    this.nodeId = typeof params?.nodeId === 'string' ? params.nodeId : run.activeNodeId;
    this.rested = false;
    this.campActionDone = false;
    this.campActionLog = '';
    this.restReports = [];
    this.selectedHeroId = run.activeParty[0]?.id ?? null;
    this.rng = new SeededRng(run.seed + run.campfiresUsed * 557 + 91);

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
    this.topBar?.syncRun(run, false, true, 'Campfire Sanctuary · Rest & Level-Up Hub');

    const livingRoster = [...run.activeParty, ...run.bench].filter((h) => h.alive);
    const hero =
      livingRoster.find((h) => h.id === this.selectedHeroId) ?? livingRoster[0];
    if (hero) this.selectedHeroId = hero.id;

    const totalPendingLvls = livingRoster.reduce((sum, h) => sum + getPendingLevelUps(h), 0);
    const totalUnspentPts = livingRoster.reduce((sum, h) => sum + h.levelUpPoints, 0);

    this.root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'campfire-shell fantasy-wood-frame';

    // Top Art Hero Banner
    const heroBanner = document.createElement('div');
    heroBanner.className = 'scene-art-hero campfire-art';
    heroBanner.style.backgroundImage = `linear-gradient(180deg, rgba(10,12,24,0.16) 0%, rgba(10,12,24,0.92) 100%), url('./assets/art/campfire_scene.png')`;
    heroBanner.innerHTML = `
      <div class="scene-art-caption" style="display:flex; justify-content:space-between; align-items:flex-end; gap:12px; width:100%;">
        <div>
          <span class="wax-seal">CAMPFIRE SANCTUARY (${run.campfiresUsed + (this.rested ? 0 : 1)}/2 IN ACT 1)</span>
          <h1 class="title-font" style="margin:4px 0 2px; font-size:22px; color:var(--gold-bright);">Borderland Campfire — Level-Up &amp; Long Rest</h1>
          <div style="font-size:11px; color:var(--ivory);">
            All party Long Rests, Level-Ups, Ability Points, Feats &amp; AI Pruning happen around the campfire.
          </div>
        </div>
        <div style="display:flex; gap:8px;">
          ${
            !this.rested
              ? `<button type="button" id="cf-rest-btn" class="retro-btn primary" style="padding:8px 14px; font-size:12px;">🔥 Take Long Rest${totalPendingLvls > 0 ? ` (+${totalPendingLvls} Level-Ups!)` : ''}</button>`
              : `<button type="button" id="cf-leave-btn" class="retro-btn primary" style="padding:8px 14px; font-size:12px;">Break Camp &amp; Return to Map ▶</button>`
          }
        </div>
      </div>
    `;
    heroBanner.querySelector('#cf-rest-btn')?.addEventListener('click', () => {
      this.restReports = performCampfireLongRest(run);
      this.rested = true;
      this.audio.play('heal');
      const lvls = this.restReports.reduce((s, r) => s + r.levelsGained, 0);
      this.toast.show(
        lvls > 0
          ? `Long Rest complete! Party gained ${lvls} level(s) & Level-Up Points!`
          : 'Long Rest complete! All living heroes restored to 100% HP.',
      );
      this.render();
    });
    heroBanner.querySelector('#cf-leave-btn')?.addEventListener('click', () => {
      if (totalUnspentPts > 0) {
        this.toast.show(`Reminder: ${totalUnspentPts} unspent Level-Up Point(s) remain — spent at any Campfire.`);
      }
      completeMapNode(run, this.nodeId);
      this.audio.play('confirm');
      this.router.goTo('ACT_MAP');
    });

    // Main Split: Left = Level-Up Desk (Parchment), Right = Camp Actions & Rest Log
    const main = document.createElement('div');
    main.className = 'campfire-main-split';

    // Left Desk
    const desk = document.createElement('div');
    desk.className = 'campfire-desk parchment';

    const tabsHtml = livingRoster
      .map((h) => {
        const pend = getPendingLevelUps(h);
        const badge =
          h.levelUpPoints > 0
            ? ` [+${h.levelUpPoints} PT]`
            : pend > 0
              ? ' [LVL READY]'
              : '';
        return `<button type="button" class="retro-btn ${h.id === hero?.id ? 'active' : 'parchment-btn'}" data-hid="${h.id}">${h.name} L${h.level}${badge}</button>`;
      })
      .join('');

    desk.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; border-bottom:2px solid #6b4e33; padding-bottom:6px; margin-bottom:8px;">
        <div style="display:flex; flex-wrap:wrap; gap:5px;" id="cf-tabs">${tabsHtml}</div>
        <span style="font-size:10.5px; font-weight:700; color:#5a3c24;">Unspent Party Points: ${totalUnspentPts}</span>
      </div>
      <div id="cf-hero-panel"></div>
    `;

    desk.querySelectorAll<HTMLButtonElement>('[data-hid]').forEach((b) => {
      b.addEventListener('click', () => {
        this.selectedHeroId = b.dataset.hid ?? null;
        this.audio.play('blip');
        this.render();
      });
    });

    if (hero) {
      this.renderHeroDesk(desk.querySelector('#cf-hero-panel')!, hero, run);
    }

    // Right Column: Rest Summary + 1 Camp Action
    const rightCol = document.createElement('div');
    rightCol.className = 'campfire-side parchment';

    const restSummaryHtml = this.rested
      ? this.restReports
          .map(
            (r) =>
              `<div style="font-size:10.5px; padding:3px 0; border-bottom:1px dashed rgba(90,60,36,0.3);">
                <strong>${r.heroName}</strong>: Full HP${r.levelsGained > 0 ? ` · <span style="color:#1e6b38; font-weight:700;">LEVEL ${r.newLevel}! (+${r.hpGained} HP, +${r.levelsGained} Pt)</span>` : ''}${r.unlockedSubclass ? ' · <strong>Subclass Unlocked!</strong>' : ''}${r.newSpells.length ? ` · Learned ${r.newSpells.join(', ')}` : ''}
              </div>`,
          )
          .join('')
      : `<div style="font-size:11px; color:var(--ink-muted);">Click <strong>Take Long Rest</strong> above to recover 100% HP and cash in banked XP into new Levels &amp; Level-Up Points!</div>`;

    rightCol.innerHTML = `
      <h3 class="title-font" style="margin:0 0 6px; font-size:15px;">Long Rest Chronicle</h3>
      <div style="margin-bottom:10px;">${restSummaryHtml}</div>
      <h3 class="title-font" style="margin:6px 0 4px; font-size:15px; border-top:2px solid #6b4e33; padding-top:8px;">Camp Action (1 / Campfire)</h3>
      <div id="cf-actions" style="display:flex; flex-direction:column; gap:6px;"></div>
    `;

    const actBox = rightCol.querySelector('#cf-actions')!;
    if (this.campActionDone) {
      actBox.innerHTML = `<div class="event-result-box passed" style="font-size:11px;"><strong>Camp Action Complete:</strong> ${this.campActionLog}</div>`;
    } else {
      const actions: Array<{ id: 'sharpen' | 'briefing' | 'forage'; label: string; desc: string }> = [
        {
          id: 'sharpen',
          label: 'Sharpen Blades',
          desc: 'Apply Oil of Sharpness (+2 Atk/Dmg) to all active heroes for next battle.',
        },
        {
          id: 'briefing',
          label: 'Tactical Briefing',
          desc: `Refill DM Inspiration Auto-Safety Net to ${run.inspiration.max}/${run.inspiration.max}.`,
        },
        {
          id: 'forage',
          label: 'Forage & Brew',
          desc: 'Brew +1 Potion of Healing into belt and gather +8 Gold.',
        },
      ];
      for (const a of actions) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'event-choice-btn';
        b.innerHTML = `<strong style="font-size:11.5px;">${a.label}</strong><div style="font-size:10px; color:var(--ink-muted);">${a.desc}</div>`;
        b.addEventListener('click', () => {
          this.campActionLog = performCampAction(run, a.id, this.rng);
          this.campActionDone = true;
          this.audio.play('confirm');
          this.toast.show(this.campActionLog);
          this.render();
        });
        actBox.appendChild(b);
      }
    }

    main.append(desk, rightCol);
    shell.append(heroBanner, main);
    this.root.appendChild(shell);
  }

  private renderHeroDesk(host: HTMLElement, h: HeroCharacter, run: RunState): void {
    const sheet = computeEffectiveSheet(h, run.blessings);
    const beh = computeBehaviorBar(h);
    const nextXp = getNextLevelXp(h.level);
    const pend = getPendingLevelUps(h);
    const abilities = buildHeroAbilities(h, sheet);
    const prunable = abilities.filter(
      (a) => a.id === 'mace' || a.id === 'thrown_dagger' || a.id === 'sacred_flame',
    );

    host.innerHTML = `
      <div style="display:flex; gap:10px; align-items:center; margin-bottom:8px;">
        <div class="cand-portrait" id="cf-port"></div>
        <div style="flex:1;">
          <div class="title-font" style="font-size:16px;">${h.name} — Lvl ${h.level} ${h.classId.toUpperCase()} (${h.subclassName})</div>
          <div style="font-size:10.5px; color:var(--ink-muted);">
            HP: <strong>${h.currentHp}/${sheet.maxHp}</strong> · AC: <strong>${sheet.ac}</strong> · DC: <strong>${sheet.spellSaveDc}</strong> · XP: <strong>${h.xp}/${nextXp}</strong>${pend > 0 ? ' <strong style="color:#1e6b38;">(Take Long Rest to Level!)</strong>' : ''}
          </div>
        </div>
        <span class="wax-seal">${h.levelUpPoints} PT${h.levelUpPoints === 1 ? '' : 'S'}</span>
      </div>

      <div style="margin-bottom:8px;">
        <div style="font-size:10px; font-weight:700; text-transform:uppercase;">Behavior Tendency Bar</div>
        <div class="behavior-bar">
          <div class="seg-offense" style="width:${beh.offensePct}%"></div>
          <div class="seg-support" style="width:${beh.supportPct}%"></div>
          <div class="seg-defense" style="width:${beh.defensePct}%"></div>
        </div>
        <div class="behavior-legend">
          <span>OFF ${beh.offensePct}%</span>
          <span>SUP ${beh.supportPct}%</span>
          <span>DEF ${beh.defensePct}%</span>
        </div>
      </div>

      <div style="font-size:10px; font-weight:700; text-transform:uppercase; margin-bottom:4px;">
        Spend Level-Up Point: +2 Ability Score (Max 20)
      </div>
      <div class="cf-stat-btns" id="cf-stats"></div>

      <div style="font-size:10px; font-weight:700; text-transform:uppercase; margin:8px 0 4px;">
        Or Spend Level-Up Point: Campfire Feat
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:6px;" id="cf-feats"></div>

      <div style="font-size:10px; font-weight:700; text-transform:uppercase; margin:8px 0 4px;">
        Prune AI Action Table (Free at Campfire)
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:6px;" id="cf-prune"></div>
    `;

    const set = getSpriteSet(h.visualKind);
    const pc = document.createElement('canvas');
    pc.width = 32;
    pc.height = 32;
    pc.className = 'pixelated';
    pc.style.width = '100%';
    pc.style.height = '100%';
    pc.getContext('2d')!.drawImage(set.portrait, 0, 0);
    host.querySelector('#cf-port')?.appendChild(pc);

    // Stat upgrade buttons
    const statHost = host.querySelector('#cf-stats')!;
    const statKeys: AbilityScore[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    for (const sk of statKeys) {
      const val = h.stats[sk];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `retro-btn ${h.levelUpPoints > 0 && val < 20 ? 'primary' : 'parchment-btn'}`;
      b.disabled = h.levelUpPoints <= 0 || val >= 20;
      b.textContent = `${sk.toUpperCase()} ${val} (+2)`;
      b.addEventListener('click', () => {
        if (spendLevelUpStat(h, sk, run.blessings)) {
          this.audio.play('confirm');
          this.toast.show(`${h.name}: +2 ${sk.toUpperCase()} (now ${h.stats[sk]})!`);
          this.render();
        }
      });
      statHost.appendChild(b);
    }

    // Feat buttons
    const featHost = host.querySelector('#cf-feats')!;
    for (const f of CAMP_FEAT_POOL) {
      const owned = h.campFeats.includes(f.id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `retro-btn ${owned ? 'active' : h.levelUpPoints > 0 ? 'primary' : 'parchment-btn'}`;
      b.disabled = owned || h.levelUpPoints <= 0;
      b.textContent = owned ? `✓ ${f.label}` : `${f.label} (1 Pt)`;
      b.dataset.tip = f.summary;
      b.addEventListener('click', () => {
        if (spendLevelUpFeat(h, f.id, run.blessings)) {
          this.audio.play('nat20');
          this.toast.show(`${h.name} mastered ${f.id}!`);
          this.render();
        }
      });
      featHost.appendChild(b);
    }

    // Prune AI buttons
    const pruneHost = host.querySelector('#cf-prune')!;
    if (prunable.length === 0) {
      pruneHost.innerHTML = `<span style="font-size:10px; color:var(--ink-muted);">AI action table is already lean (${h.trimmedAbilityIds.length > 0 ? `Pruned: ${h.trimmedAbilityIds.join(', ')}` : 'no redundant actions'}).</span>`;
    } else {
      for (const ab of prunable) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'retro-btn parchment-btn';
        b.textContent = `Prune ${ab.name}`;
        b.dataset.tip = `Remove ${ab.name} from ${h.name}'s AI decision table so they prioritize stronger actions.`;
        b.addEventListener('click', () => {
          if (pruneHeroAbility(h, ab.id)) {
            this.audio.play('blip');
            this.toast.show(`Pruned ${ab.name} from ${h.name}'s AI table!`);
            this.render();
          }
        });
        pruneHost.appendChild(b);
      }
    }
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
