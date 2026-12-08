import './styles/theme.css';

import { SPEED_PRESETS, type SpeedPreset } from './app/config';
import { SaveManager } from './app/saveManager';
import { StateMachine } from './app/stateMachine';
import { AudioManager } from './audio/audioManager';
import { KEYWORDS } from './data/keywords';
import { SceneManager } from './render/sceneManager';
import { CombatEngine } from './sim/combatEngine';
import type {
  CombatEvent,
  CombatStateSnapshot,
  EncounterId,
  FormationPresetId,
  SettingsState,
} from './sim/types';
import { CalloutManager } from './ui/callouts';
import { CombatLog } from './ui/combatLog';
import { DiceTray } from './ui/diceTray';
import { HudManager } from './ui/hud';
import { UnitInspector } from './ui/inspector';
import { MainMenu } from './ui/mainMenu';
import { ModalManager } from './ui/modals';
import { PostCombatModal } from './ui/postCombat';
import { StagingAndCombatToolbars } from './ui/stagingToolbar';
import { ToastManager } from './ui/toasts';
import { TooltipManager } from './ui/tooltips';
import { UiRoot } from './ui/uiRoot';

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const rootEl = document.getElementById('ui-root') as HTMLElement | null;
  if (!canvas || !rootEl) {
    throw new Error('Missing #game-canvas or #ui-root in index.html');
  }

  const saveManager = new SaveManager();
  let settings = saveManager.getSettings();

  const stateMachine = new StateMachine('MAIN_MENU');
  const audio = new AudioManager(settings);
  const uiRoot = new UiRoot(rootEl);
  uiRoot.setUiScale(settings.uiScale);

  const engine = new CombatEngine();
  engine.loadEncounter(saveManager.getLastEncounterId());

  const toasts = new ToastManager(uiRoot.layers.toastLayer);
  const tooltips = new TooltipManager(uiRoot.layers.tooltipLayer);
  tooltips.registerKeywords(KEYWORDS);
  tooltips.attachKeywordDelegation(uiRoot.layers.root);

  let paused = false;
  let speed: SpeedPreset = settings.defaultSpeed;
  let selectedHeroId: string | null = null;
  let highlightingWindups = false;

  const scene = new SceneManager(canvas, engine, {
    onHoverUnit: (unitId, screenPos) => {
      if (!unitId || !screenPos || stateMachine.getScreen() === 'MAIN_MENU') {
        tooltips.hide();
        return;
      }
      const snap = engine.getState();
      const unit = snap.units.find((u) => u.id === unitId);
      if (!unit) {
        tooltips.hide();
        return;
      }
      const probs = engine.getActionProbabilities(unitId);
      let intentTargetName: string | null = null;
      if (unit.team === 'enemy') {
        const targetId = engine.getEnemyIntentTarget(unitId);
        intentTargetName = snap.units.find((u) => u.id === targetId)?.name ?? null;
      }
      tooltips.showUnitHover(unit, probs, intentTargetName, screenPos);
    },
    onInspectUnit: (unitId) => {
      if (stateMachine.getScreen() === 'MAIN_MENU') return;
      openInspector(unitId);
    },
    onSelectUnit: (unitId) => {
      selectedHeroId = unitId;
      renderHudNow();
    },
    onHeroMoved: () => {
      refreshInspector();
      renderHudNow();
    },
  });
  scene.applySettings(settings);
  scene.setScreenMode('menu');

  const diceTray = new DiceTray(uiRoot.layers.hudLayer);
  const combatLog = new CombatLog(uiRoot.layers.hudLayer, () => audio.playUiClick());
  const inspector = new UnitInspector(uiRoot.layers.hudLayer, () => audio.playUiClick());

  const callouts = new CalloutManager(
    uiRoot.layers.calloutLayer,
    (pos) => scene.worldToScreen(pos),
    (unitId) => vetoHero(unitId),
    settings,
  );

  const hud = new HudManager(uiRoot.layers.hudLayer, {
    onToggleMute: () => toggleMute(),
    onOpenPauseMenu: () => openPauseModal(),
    onRollInitiative: () => startCombat(),
    onInspirationButton: () => handleInspirationButton(),
    onSelectHero: (unitId) => {
      selectedHeroId = selectedHeroId === unitId ? null : unitId;
      renderHudNow();
    },
    onInspectHero: (unitId) => openInspector(unitId),
    onDismissHint: () => updateSettings({ hintDismissed: true }),
    onUiClick: () => audio.playUiClick(),
  });

  const toolbars = new StagingAndCombatToolbars(uiRoot.layers.hudLayer, {
    onApplyFormation: (preset: FormationPresetId) => {
      const snap = engine.applyFormation(preset);
      scene.syncUnits(snap);
      renderHudNow();
    },
    onToggleOverlay: (key) => toggleOverlaySetting(key),
    onSwitchEncounter: (encounterId: EncounterId) => switchEncounter(encounterId),
    onResetFight: () => resetToStaging(),
    onTogglePause: () => togglePause(),
    onSelectSpeed: (nextSpeed) => setCombatSpeed(nextSpeed),
    onToggleMute: () => toggleMute(),
    onUiClick: () => audio.playUiClick(),
  });

  const mainMenu = new MainMenu(uiRoot.layers.screenLayer, {
    onCombatSandbox: () => enterSandboxStaging(),
    onOpenSettings: () => modals.openSettings(settings, false),
    onOpenCredits: () => modals.openCredits(),
    onLockedEntry: (label) => {
      toasts.show(`${label} unlocks in Milestone 2 / 3 — try Combat Sandbox!`, 'gold');
    },
    onToggleMute: () => toggleMute(),
    onUiClick: () => audio.playUiClick(),
  });

  const postCombat = new PostCombatModal(uiRoot.layers.modalLayer, {
    onPlayAgain: () => resetToStaging(),
    onSwitchEncounter: (nextEncounter) => switchEncounter(nextEncounter),
    onMainMenu: () => returnToMainMenu(),
    onUiClick: () => audio.playUiClick(),
  });

  const modals = new ModalManager(uiRoot.layers.modalLayer, uiRoot.layers.hudLayer, {
    onUpdateSettings: (patch) => updateSettings(patch),
    onResumeGame: () => {
      if (stateMachine.getScreen() === 'COMBAT') {
        paused = false;
        renderHudNow();
      }
    },
    onRetryBattle: () => resetToStaging(),
    onReturnMainMenu: () => returnToMainMenu(),
    onUiClick: () => audio.playUiClick(),
  });
  modals.onRequestSettings(() => {
    modals.openSettings(settings, stateMachine.getScreen() !== 'MAIN_MENU');
  });

  function updateSettings(patch: Partial<SettingsState>): void {
    settings = saveManager.updateSettings(patch);
    uiRoot.setUiScale(settings.uiScale);
    audio.applySettings(settings);
    scene.applySettings(settings);
    callouts.applySettings(settings);
    mainMenu.updateMute(settings.muted);
    renderHudNow();
  }

  function toggleMute(): void {
    const nextMuted = !settings.muted;
    updateSettings({ muted: nextMuted });
    if (!nextMuted) {
      audio.playUiClick();
    }
    toasts.show(nextMuted ? 'Audio Muted' : 'Audio Unmuted', 'info', 1600);
  }

  function toggleOverlaySetting(key: 'showRangeRings' | 'showIntentTethers' | 'showDiceMath'): void {
    const nextVal = !settings[key];
    updateSettings({ [key]: nextVal });
    const labelMap: Record<typeof key, string> = {
      showRangeRings: 'Range Rings',
      showIntentTethers: 'Enemy Intent Tethers',
      showDiceMath: 'Floating Dice Math',
    };
    toasts.show(`${labelMap[key]}: ${nextVal ? 'ON' : 'OFF'}`, 'info', 1500);
  }

  function openInspector(unitId: string): void {
    const snap = engine.getState();
    const unit = snap.units.find((u) => u.id === unitId);
    if (!unit) return;
    const probs = engine.getActionProbabilities(unitId);
    let intentTargetName: string | null = null;
    if (unit.team === 'enemy') {
      const targetId = engine.getEnemyIntentTarget(unitId);
      intentTargetName = snap.units.find((u) => u.id === targetId)?.name ?? null;
    }
    inspector.open(unit, probs, intentTargetName);
  }

  function refreshInspector(): void {
    const inspectedId = inspector.getInspectedUnitId();
    if (!inspectedId) return;
    const snap = engine.getState();
    const unit = snap.units.find((u) => u.id === inspectedId);
    const probs = unit ? engine.getActionProbabilities(inspectedId) : [];
    let intentTargetName: string | null = null;
    if (unit && unit.team === 'enemy') {
      const targetId = engine.getEnemyIntentTarget(inspectedId);
      intentTargetName = snap.units.find((u) => u.id === targetId)?.name ?? null;
    }
    inspector.refresh(unit, probs, intentTargetName);
  }

  function enterSandboxStaging(): void {
    const snap = engine.loadEncounter(saveManager.getLastEncounterId());
    goToStaging(snap);
  }

  function switchEncounter(encounterId: EncounterId): void {
    saveManager.setLastEncounterId(encounterId);
    const snap = engine.loadEncounter(encounterId);
    goToStaging(snap);
    toasts.show(`Loaded: ${snap.encounterTitle}`, 'gold', 1800);
  }

  function resetToStaging(): void {
    const snap = engine.resetEncounter();
    goToStaging(snap);
  }

  function goToStaging(snap: CombatStateSnapshot): void {
    paused = false;
    highlightingWindups = false;
    selectedHeroId = null;
    postCombat.setVisible(false);
    mainMenu.setVisible(false, settings);
    callouts.clear();
    diceTray.hide();
    combatLog.clear();
    inspector.close();

    stateMachine.goTo('STAGING');
    scene.setScreenMode('staging');
    scene.syncUnits(snap);

    hud.setVisible(true);
    combatLog.setVisible(true);
    renderHudNow();
  }

  function startCombat(): void {
    if (stateMachine.getScreen() !== 'STAGING') return;
    paused = false;
    highlightingWindups = false;
    selectedHeroId = null;
    speed = settings.defaultSpeed;
    toolbars.setBenchOpen(false);

    stateMachine.goTo('COMBAT');
    scene.setScreenMode('combat');
    const events = engine.startCombat();
    scene.syncUnits(engine.getState());
    processEvents(events);
    renderHudNow();
  }

  function returnToMainMenu(): void {
    paused = false;
    highlightingWindups = false;
    selectedHeroId = null;
    postCombat.setVisible(false);
    inspector.close();
    callouts.clear();
    diceTray.hide();
    hud.setVisible(false);
    combatLog.setVisible(false);
    toolbars.render('hidden', engine.getState(), settings, false, speed);

    stateMachine.goTo('MAIN_MENU');
    scene.setScreenMode('menu');
    mainMenu.setVisible(true, settings);
  }

  function openPauseModal(): void {
    const screen = stateMachine.getScreen();
    if (screen === 'MAIN_MENU') return;
    if (screen === 'COMBAT') {
      paused = true;
      renderHudNow();
    }
    modals.openPause(screen === 'COMBAT' || screen === 'POST_COMBAT');
  }

  function togglePause(): void {
    if (stateMachine.getScreen() !== 'COMBAT') return;
    paused = !paused;
    if (!paused) {
      highlightingWindups = false;
    }
    renderHudNow();
  }

  function setCombatSpeed(nextSpeed: SpeedPreset): void {
    speed = nextSpeed;
    renderHudNow();
  }

  function handleInspirationButton(): void {
    const snap = engine.getState();
    if (snap.phase !== 'combat') return;
    if (snap.inspirationCharges <= 0) {
      toasts.show('No DM Inspiration charges left!', 'warn');
      return;
    }
    const heroWindups = snap.activeWindups.filter((w) => w.team === 'hero');
    if (heroWindups.length === 0) {
      toasts.show('No hero is currently winding up a spell/action.', 'info');
      return;
    }
    if (heroWindups.length === 1) {
      vetoHero(heroWindups[0]!.unitId);
      return;
    }
    paused = true;
    highlightingWindups = true;
    toasts.show('Click a highlighted hero bubble (or press 1–4) to veto!', 'gold', 2800);
    renderHudNow();
  }

  function vetoHero(unitId: string): void {
    const snap = engine.getState();
    if (snap.phase !== 'combat') return;
    if (snap.inspirationCharges <= 0) {
      toasts.show('No DM Inspiration charges left!', 'warn');
      return;
    }
    const hasWindup = snap.activeWindups.some((w) => w.unitId === unitId && w.team === 'hero');
    if (!hasWindup) {
      toasts.show('That hero is not currently winding up an action.', 'info', 1600);
      return;
    }
    const events = engine.vetoWindup(unitId);
    highlightingWindups = false;
    paused = false;
    processEvents(events);
    renderHudNow();
  }

  function processEvents(events: CombatEvent[]): void {
    if (events.length === 0) return;
    const snap = engine.getState();

    scene.consumeEvents(events);
    combatLog.consumeEvents(events);
    diceTray.consumeEvents(events);
    callouts.consumeEvents(events);

    for (const ev of events) {
      switch (ev.type) {
        case 'INITIATIVE_ROLLED':
          audio.playDiceRoll();
          break;
        case 'CAST_WINDUP_START':
          audio.playCastWindup();
          break;
        case 'SPELL_CAST':
          audio.playSpell(ev.category);
          break;
        case 'ATTACK_ROLLED':
          if (ev.isCrit) {
            audio.playCrit();
          } else if (ev.isNatOne) {
            audio.playNatOne();
            if (settings.autoPauseOnNat1) {
              paused = true;
              toasts.show(`${ev.attackerName} rolled a NAT 1! (Auto-Paused)`, 'danger');
            }
          }
          break;
        case 'DAMAGE_DEALT':
          audio.playHit(ev.isCrit);
          if (settings.damageFlash && ev.amount > 0) {
            const target = snap.units.find((u) => u.id === ev.targetId);
            if (target?.team === 'hero') {
              uiRoot.triggerDamageFlash();
            }
          }
          break;
        case 'HEAL_APPLIED':
          audio.playHeal();
          break;
        case 'CONCENTRATION_BROKEN':
          audio.playConcentrationBreak();
          break;
        case 'LEGENDARY_ACTION':
          audio.playBossRoar();
          break;
        case 'BOSS_PHASE_CHANGE':
          audio.playBossRoar();
          if (settings.autoPauseOnBossPhase2) {
            paused = true;
            toasts.show(`${ev.unitName} entered Phase 2! (Auto-Paused)`, 'danger');
          }
          break;
        case 'INSPIRATION_REROLL':
          audio.playInspirationVeto();
          toasts.show(
            `DM Veto: ${ev.unitName} switched ${ev.vetoedActionName} → ${ev.newActionName}`,
            'gold',
            2200,
          );
          break;
        case 'UNIT_DOWNED':
          if (ev.team === 'hero' && settings.autoPauseOnDowned) {
            paused = true;
            toasts.show(`${ev.unitName} fell to 0 HP! (Auto-Paused)`, 'danger');
          }
          break;
        case 'COMBAT_ENDED':
          if (ev.outcome === 'victory') {
            audio.playVictory();
          } else {
            audio.playDefeat();
          }
          stateMachine.goTo('POST_COMBAT');
          scene.setScreenMode('post_combat');
          postCombat.setVisible(true, engine.getState());
          break;
        default:
          break;
      }
    }
  }

  function renderHudNow(): void {
    const screen = stateMachine.getScreen();
    if (screen === 'MAIN_MENU') {
      toolbars.render('hidden', engine.getState(), settings, paused, speed);
      return;
    }
    const snap = engine.getState();
    hud.render(snap, settings, {
      selectedHeroId,
      highlightingWindups,
    });
    const toolbarMode =
      screen === 'STAGING' ? 'staging' : screen === 'COMBAT' ? 'combat' : 'hidden';
    toolbars.render(toolbarMode, snap, settings, paused, speed);
  }

  // Keyboard shortcuts
  window.addEventListener('keydown', (ev) => {
    const key = ev.key;

    if (key === 'F9') {
      ev.preventDefault();
      modals.toggleDebug();
      return;
    }

    if (key === 'Escape') {
      ev.preventDefault();
      if (modals.isOpen()) {
        modals.close();
        return;
      }
      if (inspector.getInspectedUnitId()) {
        inspector.close();
        return;
      }
      if (stateMachine.getScreen() === 'STAGING' || stateMachine.getScreen() === 'COMBAT') {
        openPauseModal();
      }
      return;
    }

    const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
      return;
    }
    if (modals.isOpen()) return;

    const screen = stateMachine.getScreen();
    if (screen === 'MAIN_MENU') return;

    if (ev.code === 'Space') {
      ev.preventDefault();
      if (screen === 'STAGING') {
        startCombat();
      } else if (screen === 'COMBAT') {
        togglePause();
      }
      return;
    }

    if (key === '1' || key === '2' || key === '3' || key === '4') {
      if (screen === 'COMBAT') {
        const slotIdx = Number(key) - 1;
        const hero = engine
          .getState()
          .units.find((u) => u.team === 'hero' && u.slotIndex === slotIdx);
        if (hero) {
          vetoHero(hero.id);
        }
      }
      return;
    }

    const lower = key.toLowerCase();
    if (lower === 'q' || lower === 'e') {
      if (screen === 'COMBAT') {
        const idx = SPEED_PRESETS.indexOf(speed);
        const nextIdx =
          lower === 'q' ? Math.max(0, idx - 1) : Math.min(SPEED_PRESETS.length - 1, idx + 1);
        setCombatSpeed(SPEED_PRESETS[nextIdx]!);
      }
      return;
    }

    if (lower === 'r') {
      toggleOverlaySetting('showRangeRings');
    } else if (lower === 't') {
      toggleOverlaySetting('showIntentTethers');
    } else if (lower === 'd') {
      toggleOverlaySetting('showDiceMath');
    } else if (lower === 'l') {
      combatLog.toggle();
    }
  });

  // Expose read-only QA/Debug state helper
  Object.defineProperty(window, '__NAT1_DEBUG__', {
    configurable: true,
    get: () => {
      const snap = engine.getState();
      return {
        screen: stateMachine.getScreen(),
        phase: snap.phase,
        encounterId: snap.encounterId,
        units: snap.units.map((u) => ({
          id: u.id,
          name: u.name,
          team: u.team,
          hp: u.hp,
          maxHp: u.maxHp,
          pos: { ...u.pos },
          isDowned: u.isDowned,
          isDead: u.isDead,
        })),
        activeWindups: snap.activeWindups.map((w) => ({
          unitId: w.unitId,
          unitName: w.unitName,
          actionName: w.actionName,
          category: w.category,
        })),
        logOpen: combatLog.isOpen(),
        uiScale: settings.uiScale,
      };
    },
  });

  // Initial menu state
  mainMenu.setVisible(true, settings);

  // Main animation & simulation loop
  let lastTime = performance.now();
  let hudRefreshAccum = 0;
  let inspectorRefreshAccum = 0;
  let fpsSmoothed = 60;

  function tick(now: number): void {
    const dtRaw = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    if (dtRaw > 0.0001) {
      fpsSmoothed = fpsSmoothed * 0.9 + (1 / dtRaw) * 0.1;
    }

    const screen = stateMachine.getScreen();
    if (screen === 'COMBAT' && !paused && !modals.isOpen()) {
      let remainingSim = dtRaw * speed;
      while (remainingSim > 0.0001) {
        const chunk = Math.min(0.05, remainingSim);
        remainingSim -= chunk;
        const events = engine.step(chunk);
        if (events.length > 0) {
          processEvents(events);
        }
        if (engine.getState().phase !== 'combat') {
          break;
        }
      }
    }

    const snap = engine.getState();
    scene.update(dtRaw, snap);
    callouts.update(dtRaw, snap, highlightingWindups);

    hudRefreshAccum += dtRaw;
    if (hudRefreshAccum >= 0.08) {
      hudRefreshAccum = 0;
      if (stateMachine.getScreen() === 'COMBAT') {
        renderHudNow();
      }
      if (modals.isDebugVisible()) {
        modals.updateDebugOverlay({
          fps: fpsSmoothed,
          screen: stateMachine.getScreen(),
          snapshot: snap,
          uiScale: settings.uiScale,
          logOpen: combatLog.isOpen(),
        });
      }
    }

    inspectorRefreshAccum += dtRaw;
    if (inspectorRefreshAccum >= 0.25) {
      inspectorRefreshAccum = 0;
      if (stateMachine.getScreen() === 'COMBAT') {
        refreshInspector();
      }
    }

    window.requestAnimationFrame(tick);
  }

  window.requestAnimationFrame(tick);
}

bootstrap();
