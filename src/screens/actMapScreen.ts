import { BLESSINGS } from '../data/blessings.ts';
import type { Router, Screen } from '../app/router.ts';
import type { ScreenId } from '../app/stateMachine.ts';
import type { IAudioManager } from '../audio/audioManager.ts';
import type { SceneManager } from '../render/sceneManager.ts';
import { getPendingLevelUps } from '../sim/characterGen.ts';
import type { RunState } from '../sim/economy.ts';
import {
  ACT_NAMES,
  getMapNode,
  getReachableNodeIds,
  type MapNode,
  type MapNodeType,
} from '../sim/mapGen.ts';
import type { ToastUI } from '../ui/toast.ts';
import { TopBarUI } from '../ui/topBar.ts';

const NODE_ICON: Record<MapNodeType, string> = {
  combat: '⚔',
  elite: '☠',
  event: '?',
  outpost: '⚖',
  campfire: '🔥',
  boss: '♛',
};

const NODE_TAG: Record<MapNodeType, string> = {
  combat: 'SKIRMISH',
  elite: 'ELITE',
  event: 'EVENT',
  outpost: 'OUTPOST',
  campfire: 'CAMPFIRE',
  boss: 'ACT BOSS',
};

function nodeCoords(node: MapNode): { xPct: number; yPct: number } {
  // Rank 1..9 mapped horizontally left -> right (7% to 92%)
  const xPct = 7 + ((node.rank - 1) / 8) * 84;
  // Lane 0 (top), 1 (center), 2 (bottom)
  const yPct = node.lane === 0 ? 22 : node.lane === 1 ? 50 : 78;
  return { xPct, yPct };
}

export class ActMapScreen implements Screen {
  private root: HTMLElement | null = null;
  private topBar: TopBarUI | null = null;
  private hoveredNode: MapNode | null = null;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly router: Router,
    private readonly sceneManager: SceneManager,
    private readonly audio: IAudioManager,
    private readonly toast: ToastUI,
    private readonly getRunState: () => RunState,
  ) {}

  public enter(_id: ScreenId): void {
    this.hoveredNode = null;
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

  private selectNode(node: MapNode): void {
    const run = this.getRunState();
    const reachable = getReachableNodeIds(run.actMap);
    if (!reachable.includes(node.id)) {
      this.toast.show('Follow a connected trail from your current rank.');
      return;
    }

    run.activeNodeId = node.id;
    this.audio.play('confirm');

    if (node.type === 'campfire') {
      this.router.goTo('CAMPFIRE', { nodeId: node.id });
    } else if (node.type === 'event') {
      this.router.goTo('EVENT', { eventId: node.eventId, nodeId: node.id });
    } else if (node.type === 'outpost') {
      // Fresh waystation stock at each new Outpost node
      run.waystation = null;
      this.router.goTo('RECRUITMENT', { nodeId: node.id });
    } else {
      this.router.goTo('STAGING', {
        encounterId: node.encounterId ?? 'wave1',
        nodeId: node.id,
      });
    }
  }

  private render(): void {
    if (!this.root) return;
    const run = this.getRunState();
    const map = run.actMap;
    const reachable = new Set(getReachableNodeIds(map));
    const visited = new Set(map.visitedNodeIds);

    this.topBar?.syncRun(run, false, true, ACT_NAMES[map.act]);

    this.root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'map-shell fantasy-wood-frame';

    // Header Banner
    const header = document.createElement('div');
    header.className = 'map-header';
    const readyCount = [...run.activeParty, ...run.bench].filter(
      (h) => getPendingLevelUps(h) > 0,
    ).length;
    header.innerHTML = `
      <div>
        <div class="title-font" style="font-size:20px; color:var(--gold-bright);">${ACT_NAMES[map.act]}</div>
        <div style="font-size:11px; color:#d7e0f5;">
          Choose your next trail node · Guaranteed Campfires at <strong>Rank 4</strong> &amp; <strong>Rank 8</strong> before the Act 1 Boss
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        ${readyCount > 0 ? `<span class="badge-pill" style="border-color:#4cd97b; color:#82f0a6;">${readyCount} Hero(es) Ready to Level at Campfire!</span>` : ''}
        <button type="button" id="map-roster-btn" class="retro-btn">[I] Party &amp; Pack</button>
      </div>
    `;
    header.querySelector('#map-roster-btn')?.addEventListener('click', () => {
      this.router.openOverlay('ROSTER_DRAWER');
    });

    // Illustrated Parchment Map Canvas + SVG Trails + Interactive Node Medallions
    const board = document.createElement('div');
    board.className = 'map-board';
    board.style.backgroundImage = `url('./assets/art/act1_map_bg.png')`;

    // Rank column headers (R1 .. R9)
    const rankLabels = [
      'R1 · Wave 1',
      'R2 · Wave 2',
      'R3 · Trail',
      'R4 · Camp',
      'R5 · Wilds',
      'R6 · Cross',
      'R7 · Gate',
      'R8 · Camp',
      'R9 · BOSS',
    ];
    rankLabels.forEach((lbl, idx) => {
      const tag = document.createElement('div');
      tag.className = `map-rank-label ${idx === 3 || idx === 7 ? 'camp-rank' : idx === 8 ? 'boss-rank' : ''}`;
      tag.style.left = `${7 + (idx / 8) * 84}%`;
      tag.textContent = lbl;
      board.appendChild(tag);
    });

    // SVG Paths
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 1000 500');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.classList.add('map-trails-svg');

    for (const node of map.nodes) {
      const a = nodeCoords(node);
      for (const nextId of node.nextIds) {
        const tgt = getMapNode(map, nextId);
        if (!tgt) continue;
        const b = nodeCoords(tgt);
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', `${a.xPct * 10}`);
        line.setAttribute('y1', `${a.yPct * 5}`);
        line.setAttribute('x2', `${b.xPct * 10}`);
        line.setAttribute('y2', `${b.yPct * 5}`);

        const isActiveTrail =
          (node.id === map.currentNodeId && reachable.has(tgt.id)) ||
          (visited.has(node.id) && visited.has(tgt.id));
        line.setAttribute(
          'stroke',
          isActiveTrail ? '#c97b18' : 'rgba(66, 44, 24, 0.45)',
        );
        line.setAttribute('stroke-width', isActiveTrail ? '5' : '3');
        line.setAttribute('stroke-dasharray', isActiveTrail ? '0' : '9 7');
        svg.appendChild(line);
      }
    }
    board.appendChild(svg);

    // Interactive Nodes
    for (const node of map.nodes) {
      const { xPct, yPct } = nodeCoords(node);
      const isReach = reachable.has(node.id);
      const isVis = visited.has(node.id);
      const isCur = map.currentNodeId === node.id;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `map-node node-${node.type} ${isReach ? 'reachable' : ''} ${isVis ? 'visited' : ''} ${isCur ? 'current' : ''}`;
      btn.style.left = `${xPct}%`;
      btn.style.top = `${yPct}%`;
      btn.dataset.nodeId = node.id;
      btn.innerHTML = `
        <span class="map-node-icon">${isVis ? '✓' : NODE_ICON[node.type]}</span>
        <span class="map-node-caption">${NODE_TAG[node.type]}</span>
      `;
      btn.addEventListener('mouseenter', () => {
        this.hoveredNode = node;
        this.updateInspector(shell, run);
      });
      btn.addEventListener('click', () => this.selectNode(node));
      board.appendChild(btn);
    }

    // Bottom Parchment Bar: Hovered Node Inspector + Active Blessings + Party Vitality
    const footer = document.createElement('div');
    footer.className = 'map-footer parchment';
    footer.innerHTML = `
      <div class="map-inspector" id="map-inspector"></div>
      <div class="map-party-strip" id="map-party-strip"></div>
    `;

    shell.append(header, board, footer);
    this.root.appendChild(shell);
    this.updateInspector(shell, run);
    this.renderPartyStrip(footer.querySelector('#map-party-strip')!, run);
  }

  private updateInspector(shell: HTMLElement, run: RunState): void {
    const el = shell.querySelector('#map-inspector');
    if (!el) return;
    const reachable = getReachableNodeIds(run.actMap);
    const preview =
      this.hoveredNode ?? getMapNode(run.actMap, reachable[0] ?? null);

    if (!preview) {
      el.innerHTML = `<strong>Act 1 Complete!</strong> Claim your victory chronicle.`;
      return;
    }

    const canGo = reachable.includes(preview.id);
    const visited = run.actMap.visitedNodeIds.includes(preview.id);
    const statusTxt = visited
      ? 'CLEARED'
      : canGo
        ? 'CLICK TO EMBARK'
        : `RANK ${preview.rank} (AHEAD)`;

    el.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px;">
        <span class="wax-seal">${NODE_TAG[preview.type]}</span>
        <strong class="title-font" style="font-size:15px;">${preview.label}</strong>
        <span style="font-size:10px; font-weight:700; color:${canGo ? '#1e6b38' : 'var(--ink-muted)'};">[${statusTxt}]</span>
      </div>
      <div style="font-size:11px; color:var(--ink-muted); margin-top:2px;">${preview.subtitle}</div>
    `;
  }

  private renderPartyStrip(host: HTMLElement, run: RunState): void {
    const blessTxt =
      run.blessings.length > 0
        ? run.blessings.map((id) => `${BLESSINGS[id].sigil} ${BLESSINGS[id].domain}`).join(' · ')
        : 'No Blessing';
    const heroesHtml = run.activeParty
      .map((h) => {
        const pend = getPendingLevelUps(h);
        return `<span class="map-hero-chip ${!h.alive ? 'fallen' : ''}"><strong>${h.name}</strong> L${h.level} (${h.currentHp}/${h.maxHp})${pend > 0 ? ' ★' : ''}</span>`;
      })
      .join('');
    host.innerHTML = `
      <div style="font-size:10px; font-weight:700; color:#5a3c24; margin-bottom:3px;">Blessings: ${blessTxt}</div>
      <div style="display:flex; flex-wrap:wrap; gap:5px;">${heroesHtml}</div>
    `;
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
