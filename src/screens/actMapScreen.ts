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

/** Hand-drawn ink SVG landmark icons for each map node type */
const NODE_SVG: Record<MapNodeType, string> = {
  // Crossed swords
  combat: `<svg viewBox="0 0 24 24" class="map-landmark-svg"><path d="M4 20l6-6m-4-4l12 12M20 4l-6 6m4 4L6 2M3 17l4 4m14-4l-4 4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>`,
  // Horned elite skull
  elite: `<svg viewBox="0 0 24 24" class="map-landmark-svg"><path d="M5 6C3 4 3 2 5 2c1 2 2 3 3 4m11 0c2-2 2-4 0-4-1 2-2 3-3 4M6 12a6 6 0 1112 0c0 2.5-1 4-2 5v2H8v-2c-1-1-2-2.5-2-5z" stroke="currentColor" stroke-width="1.9" fill="none"/><circle cx="9.5" cy="12" r="1.4" fill="currentColor"/><circle cx="14.5" cy="12" r="1.4" fill="currentColor"/><path d="M10 19v-2m4 2v-2" stroke="currentColor" stroke-width="1.6"/></svg>`,
  // Glowing '?' scroll
  event: `<svg viewBox="0 0 24 24" class="map-landmark-svg"><rect x="5" y="3" width="14" height="18" rx="2" stroke="currentColor" stroke-width="1.9" fill="none"/><path d="M9.5 9.2a2.6 2.6 0 114.6 1.6c-.9.9-2.1 1.4-2.1 2.7m0 3.2v.4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" fill="none"/></svg>`,
  // Guild Outpost scales / tavern roof
  outpost: `<svg viewBox="0 0 24 24" class="map-landmark-svg"><path d="M3 11l9-7 9 7M6 10v10h12V10M10 20v-6h4v6" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/></svg>`,
  // Blazing Campfire + Town Crest
  campfire: `<svg viewBox="0 0 24 24" class="map-landmark-svg"><path d="M12 3c2 3.2 4.5 5.4 4.5 9a4.5 4.5 0 11-9 0c0-1.9.9-3.6 2.1-5 .3 1.4 1.1 2.1 2.1 2.3C11.1 6.8 11.4 4.8 12 3z" fill="currentColor"/><path d="M5 19l14-2M5 17l14 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  // Crowned Boss Citadel
  boss: `<svg viewBox="0 0 24 24" class="map-landmark-svg"><path d="M4 18l-1-9 5 4 4-7 4 7 5-4-1 9H4zm0 2h16" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/></svg>`,
};

const NODE_TAG: Record<MapNodeType, string> = {
  combat: 'SKIRMISH',
  elite: 'ELITE',
  event: 'EVENT',
  outpost: 'OUTPOST',
  campfire: 'TOWN',
  boss: 'ACT BOSS',
};

function nodeCoords(node: MapNode): { xPct: number; yPct: number } {
  const xPct = 7 + ((node.rank - 1) / 8) * 84;
  const yPct = node.lane === 0 ? 23 : node.lane === 1 ? 52 : 80;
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
    this.audio.playMusic('music:map');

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
      this.toast.show('Follow a hand-inked trail connected to your current wax seal.');
      return;
    }

    run.activeNodeId = node.id;
    this.audio.play('confirm');

    if (node.type === 'campfire') {
      run.waystation = null;
      this.router.goTo('CAMPFIRE', { nodeId: node.id });
    } else if (node.type === 'event') {
      this.router.goTo('EVENT', { eventId: node.eventId, nodeId: node.id });
    } else if (node.type === 'outpost') {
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

    // Illuminated Parchment Header Banner
    const header = document.createElement('div');
    header.className = 'map-header parchment';
    const readyCount = [...run.activeParty, ...run.bench].filter(
      (h) => getPendingLevelUps(h) > 0,
    ).length;
    header.innerHTML = `
      <div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span class="ribbon-banner">EXPEDITION ATLAS</span>
          <span class="title-font" style="font-size:19px;">${ACT_NAMES[map.act]}</span>
        </div>
        <div style="font-size:11px; color:var(--ink-muted); margin-top:2px;">
          Chart your course to the Citadel · Guaranteed <strong>Town</strong> sanctuaries at <strong>Rank 4</strong> &amp; <strong>Rank 8</strong>
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        ${readyCount > 0 ? `<span class="wax-seal emerald">${readyCount} Hero Ready to Level!</span>` : ''}
        <button type="button" id="map-roster-btn" class="retro-btn parchment-btn">[I] Roster &amp; Items</button>
      </div>
    `;
    header.querySelector('#map-roster-btn')?.addEventListener('click', () => {
      this.audio.play('blip');
      this.router.openOverlay('ROSTER_DRAWER');
    });

    // Pure Blank Aged Parchment Paper (ZERO compass, ZERO grid/ledger lines!)
    const board = document.createElement('div');
    board.className = 'map-board';
    const paperGrainSvg = encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.09'/></svg>`,
    );
    board.style.backgroundColor = '#e6d3ad';
    board.style.backgroundImage = [
      `radial-gradient(ellipse at 50% 48%, rgba(250, 240, 214, 0.72) 0%, rgba(228, 206, 164, 0.42) 64%, rgba(168, 132, 82, 0.48) 100%)`,
      `radial-gradient(circle at 18% 22%, rgba(182, 142, 88, 0.14) 0%, transparent 45%)`,
      `radial-gradient(circle at 84% 78%, rgba(164, 122, 72, 0.16) 0%, transparent 48%)`,
      `url("data:image/svg+xml,${paperGrainSvg}")`,
    ].join(', ');
    board.style.backgroundSize = '100% 100%, 100% 100%, 100% 100%, 220px 220px';
    board.style.backgroundRepeat = 'no-repeat, no-repeat, no-repeat, repeat';

    const rankLabels = [
      'I · Wave 1',
      'II · Wave 2',
      'III · Trail',
      'IV · Town',
      'V · Wilds',
      'VI · Crossing',
      'VII · Gate',
      'VIII · Town',
      'IX · CITADEL',
    ];
    rankLabels.forEach((lbl, idx) => {
      const tag = document.createElement('div');
      tag.className = `map-rank-label ${idx === 3 || idx === 7 ? 'camp-rank' : idx === 8 ? 'boss-rank' : ''}`;
      tag.style.left = `${7 + (idx / 8) * 84}%`;
      tag.textContent = lbl;
      board.appendChild(tag);
    });

    // Black Dashed Node-to-Node Trail Paths (the ONLY lines on the entire map)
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
        const x1 = a.xPct * 10;
        const y1 = a.yPct * 5;
        const x2 = b.xPct * 10;
        const y2 = b.yPct * 5;

        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', `${x1}`);
        line.setAttribute('y1', `${y1}`);
        line.setAttribute('x2', `${x2}`);
        line.setAttribute('y2', `${y2}`);

        const isVisitedEdge = visited.has(node.id) && visited.has(tgt.id);
        const isNextEdge = node.id === map.currentNodeId && reachable.has(tgt.id);

        if (isNextEdge) {
          line.setAttribute('stroke', '#111111');
          line.setAttribute('stroke-width', '4.2');
          line.setAttribute('stroke-dasharray', '10 7');
        } else if (isVisitedEdge) {
          line.setAttribute('stroke', '#111111');
          line.setAttribute('stroke-width', '3.8');
          line.setAttribute('stroke-dasharray', '8 6');
        } else {
          line.setAttribute('stroke', 'rgba(17, 17, 17, 0.52)');
          line.setAttribute('stroke-width', '2.6');
          line.setAttribute('stroke-dasharray', '7 7');
        }
        line.setAttribute('stroke-linecap', 'round');
        svg.appendChild(line);
      }
    }
    board.appendChild(svg);

    // Illustrated Landmark Nodes + Wax Ring on Current Node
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
        ${isCur ? '<span class="current-wax-ring" aria-hidden="true"></span>' : ''}
        <span class="map-node-icon">${isVis ? '✓' : NODE_SVG[node.type]}</span>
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
    const sealTone = preview.type === 'campfire' ? 'gold' : preview.type === 'outpost' ? 'emerald' : 'crimson';
    const titleLabel = preview.type === 'campfire' ? 'Borderland Town' : preview.label;

    el.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        <span class="wax-seal ${sealTone}">${NODE_TAG[preview.type]}</span>
        <strong class="title-font" style="font-size:15px;">${titleLabel}</strong>
        <span style="font-size:10px; font-weight:700; color:${canGo ? '#1e6b38' : 'var(--ink-muted)'};">[${statusTxt}]</span>
      </div>
      <div style="font-size:11px; color:var(--ink-muted); margin-top:2px;">
        ${preview.type === 'campfire' ? 'Town Sanctuary: Long Rest & Level-Up, Tavern Recruiting, Outpost Services, and Roster & Inventory Management.' : preview.subtitle}
      </div>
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
      <div style="display:flex; flex-wrap:wrap; justify-content:flex-end; gap:5px;">${heroesHtml}</div>
    `;
  }

  public onKey(): boolean {
    return false;
  }

  public update(): void {}

  public exit(): void {
    this.topBar?.dispose();
    this.topBar = null;
    this.root?.remove();
    this.root = null;
  }
}
