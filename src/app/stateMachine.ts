import type { ScreenId } from '../sim/types';

export const ALL_SCREEN_IDS: readonly ScreenId[] = [
  'MAIN_MENU',
  'TAVERN_DRAFT',
  'ACT_MAP',
  'STAGING',
  'COMBAT',
  'POST_COMBAT',
  'RECRUITMENT',
  'CAMPFIRE',
  'EVENT',
  'RELIC_DRAFT',
  'ROSTER_DRAWER',
  'GUILD_HUB',
  'BESTIARY',
  'RUN_SUMMARY',
] as const;

const M1_IMPLEMENTED_SCREENS = new Set<ScreenId>([
  'MAIN_MENU',
  'STAGING',
  'COMBAT',
  'POST_COMBAT',
]);

export type ScreenListener = (next: ScreenId, prev: ScreenId) => void;

export class StateMachine {
  private current: ScreenId;
  private previous: ScreenId;
  private listeners = new Set<ScreenListener>();

  constructor(initial: ScreenId = 'MAIN_MENU') {
    this.current = initial;
    this.previous = initial;
  }

  getScreen(): ScreenId {
    return this.current;
  }

  getPreviousScreen(): ScreenId {
    return this.previous;
  }

  isImplementedInM1(screenId: ScreenId): boolean {
    return M1_IMPLEMENTED_SCREENS.has(screenId);
  }

  goTo(next: ScreenId): boolean {
    if (next === this.current) return false;
    const prev = this.current;
    this.previous = prev;
    this.current = next;
    for (const listener of this.listeners) {
      listener(next, prev);
    }
    return true;
  }

  subscribe(listener: ScreenListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
