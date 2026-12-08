import type { Router } from './router.ts';
import type { ToastUI } from '../ui/toast.ts';

export function installGlobalHotkeys(router: Router, toast: ToastUI): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'SELECT' ||
        target.tagName === 'TEXTAREA')
    ) {
      return;
    }

    const topOverlay = router.getTopOverlayInstance();
    if (topOverlay?.onKey && topOverlay.onKey(e)) {
      return;
    }

    if (!topOverlay) {
      const screen = router.getActiveScreen();
      if (screen?.onKey && screen.onKey(e)) {
        return;
      }
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      if (router.machine.topOverlay) {
        router.closeOverlay();
      } else {
        const cur = router.machine.current;
        if (cur === 'STAGING' || cur === 'COMBAT' || cur === 'POST_COMBAT') {
          router.openOverlay('PAUSE_MODAL');
        }
      }
      return;
    }

    if (router.machine.topOverlay) return;

    const cur = router.machine.current;
    if (cur === 'MAIN_MENU') return;

    const k = e.key.toLowerCase();
    if (k === 'i') {
      if (router.machine.topOverlay === 'ROSTER_DRAWER') {
        router.closeOverlay();
      } else if (
        ['STAGING', 'COMBAT', 'POST_COMBAT', 'RECRUITMENT'].includes(router.machine.current) &&
        router.machine.topOverlay === null
      ) {
        router.openOverlay('ROSTER_DRAWER');
      } else {
        toast.show('Open a Run or Combat Sandbox to view Party Roster');
      }
    } else if (k === 'm') {
      toast.show('Act Map — Milestone 4');
    } else if (k === 'b') {
      toast.show('Bestiary — Milestone 4 (Viewable from Main Menu)');
    }
  };

  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}
