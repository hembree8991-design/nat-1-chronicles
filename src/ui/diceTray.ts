import type { IAudioManager } from '../audio/audioManager.ts';

export interface DiceTrayEntry {
  title: string;
  sub: string;
  roll: number;
  highlight?: 'gold' | 'crimson' | 'normal';
}

export class DiceTrayUI {
  private readonly el: HTMLElement;
  private readonly labelEl: HTMLElement;
  private readonly subEl: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  private readonly queue: DiceTrayEntry[] = [];
  private active: DiceTrayEntry | null = null;
  private elapsed = 0;

  constructor(parent: HTMLElement, private readonly audio: IAudioManager) {
    this.el = document.createElement('div');
    this.el.className = 'dice-tray retro-panel';

    this.labelEl = document.createElement('div');
    this.labelEl.className = 'dice-tray-label';

    this.canvas = document.createElement('canvas');
    this.canvas.width = 76;
    this.canvas.height = 76;
    this.canvas.className = 'pixelated';
    this.ctx = this.canvas.getContext('2d')!;

    this.subEl = document.createElement('div');
    this.subEl.className = 'dice-tray-sub';

    this.el.append(this.labelEl, this.canvas, this.subEl);
    parent.appendChild(this.el);
  }

  public enqueue(entry: DiceTrayEntry): void {
    if (this.queue.length >= 3) {
      this.queue.shift();
    }
    this.queue.push(entry);
    if (!this.active) {
      this.next();
    }
  }

  private next(): void {
    const item = this.queue.shift() ?? null;
    this.active = item;
    this.elapsed = 0;
    if (!item) {
      this.el.classList.remove('visible');
      return;
    }
    this.el.classList.add('visible');
    this.labelEl.textContent = item.title;
    this.subEl.textContent = 'Rolling d20...';
    this.audio.play('dice');
  }

  public update(realDt: number): void {
    if (!this.active) return;
    this.elapsed += realDt;

    const spinDur = 0.78;
    const totalDur = 1.5;

    if (this.elapsed >= totalDur) {
      this.next();
      return;
    }

    const spinning = this.elapsed < spinDur;
    const angle = spinning ? this.elapsed * 11 : 0;
    const displayNum = spinning ? 1 + Math.floor(Math.random() * 20) : this.active.roll;
    if (!spinning) {
      this.subEl.textContent = this.active.sub;
    }

    this.drawD20(displayNum, angle, spinning ? 'normal' : (this.active.highlight ?? 'normal'));
  }

  private drawD20(num: number, angle: number, style: 'gold' | 'crimson' | 'normal'): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(angle);

    const r = 30;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }

    // Outer hex fill
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = style === 'gold' ? '#6b4c0c' : style === 'crimson' ? '#5c1414' : '#1b2b52';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = style === 'crimson' ? '#ff7b7b' : '#d8b46a';
    ctx.stroke();

    // Inner icosahedron facet lines
    const ir = 15;
    const inner: Array<[number, number]> = [
      [0, -ir],
      [ir * 0.9, ir * 0.6],
      [-ir * 0.9, ir * 0.6],
    ];
    ctx.beginPath();
    inner.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.strokeStyle = 'rgba(247, 239, 216, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    inner.forEach(([ix, iy], i) => {
      const [ox, oy] = pts[(i * 2) % 6];
      ctx.beginPath();
      ctx.moveTo(ix, iy);
      ctx.lineTo(ox, oy);
      ctx.stroke();
    });

    ctx.restore();

    // Centered crisp d20 number
    ctx.fillStyle = style === 'gold' ? '#fff3a1' : style === 'crimson' ? '#ffd4d4' : '#f7efd8';
    ctx.font = 'bold 18px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${num}`, w / 2, h / 2 + 1);
  }

  public clear(): void {
    this.queue.length = 0;
    this.active = null;
    this.elapsed = 0;
    this.el.classList.remove('visible');
  }

  public dispose(): void {
    this.el.remove();
  }
}
