import type { HeroCharacter } from '../sim/characterGen.ts';
import type { RunState } from '../sim/economy.ts';

export interface BenchDrawerCallbacks {
  onSwapBench: (activeIdx: number, benchIdx: number) => void;
}

export class BenchDrawerUI {
  private readonly dock: HTMLElement;
  private readonly tab: HTMLButtonElement;
  private readonly drawer: HTMLElement;
  private open = false;
  private lastKey = '';

  constructor(
    parent: HTMLElement,
    private readonly cb?: BenchDrawerCallbacks,
  ) {
    this.dock = document.createElement('aside');
    this.dock.className = 'bench-dock';

    this.tab = document.createElement('button');
    this.tab.className = 'retro-btn bench-tab';
    this.tab.textContent = 'BENCH 0/2';
    this.tab.addEventListener('click', () => {
      this.tab.blur();
      this.open = !this.open;
      this.drawer.classList.toggle('collapsed', !this.open);
    });

    this.drawer = document.createElement('div');
    this.drawer.className = 'bench-drawer retro-panel collapsed';

    this.dock.append(this.tab, this.drawer);
    parent.appendChild(this.dock);
  }

  public sync(run: RunState): void {
    const key = [
      run.bench.map((b) => `${b.id}:${b.currentHp}:${b.alive}`).join(','),
      run.activeParty.map((a) => `${a.id}:${a.name.slice(0, 6)}`).join(','),
    ].join('|');

    if (key === this.lastKey) return;
    this.lastKey = key;

    this.tab.textContent = `BENCH ${run.bench.length}/2`;
    this.drawer.innerHTML = `<div class="title-font" style="font-size:12px; color:var(--gold-bright);">Camp Bench (${run.bench.length}/2)</div>`;

    for (let bIdx = 0; bIdx < 2; bIdx++) {
      const hero: HeroCharacter | undefined = run.bench[bIdx];
      const slot = document.createElement('div');
      slot.className = 'bench-slot';

      if (!hero) {
        slot.innerHTML = `<div style="opacity:0.65;">Slot ${bIdx + 1} — Empty</div>`;
        this.drawer.appendChild(slot);
        continue;
      }

      const hdr = document.createElement('div');
      hdr.style.cssText = 'font-weight:700; color:var(--parchment); margin-bottom:2px;';
      hdr.textContent = `${hero.name} (L${hero.level} ${hero.classId.slice(0, 3).toUpperCase()})`;

      const hpEl = document.createElement('div');
      hpEl.style.cssText = 'font-size:10px; margin-bottom:4px; color:var(--gold-soft);';
      hpEl.textContent = hero.alive ? `HP ${hero.currentHp}/${hero.maxHp}` : 'FALLEN (Needs Revival)';

      const swapRow = document.createElement('div');
      swapRow.style.cssText = 'display:flex; gap:3px; flex-wrap:wrap;';
      run.activeParty.forEach((act, aIdx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'retro-btn';
        b.style.cssText = 'padding:2px 5px; font-size:9px;';
        b.textContent = `⇄ ${act.name.split(' ')[0].slice(0, 5)}`;
        b.dataset.tip = `Swap ${hero.name} into active slot ${aIdx + 1} (${act.name})`;
        b.addEventListener('click', () => {
          b.blur();
          this.cb?.onSwapBench(aIdx, bIdx);
        });
        swapRow.appendChild(b);
      });

      slot.append(hdr, hpEl, swapRow);
      this.drawer.appendChild(slot);
    }
  }

  public setVisible(visible: boolean): void {
    this.dock.style.display = visible ? 'flex' : 'none';
  }

  public dispose(): void {
    this.dock.remove();
  }
}
