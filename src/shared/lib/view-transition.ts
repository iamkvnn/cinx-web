/**
 * Which way the next route transition slides (transitions.css reads html[data-nav-dir]).
 * Links that go "back" (an earlier tab, leaving the player, back to the cart) call markBack() on click;
 * Back and Forward in the browser are told apart by the history index React Router keeps in history.state.idx.
 */
let backPending = false;

export function markBack() {
  backPending = true;
}

interface NavState {
  historyAction: string;
  location: { key: string };
  navigation: { state: string };
}

const indexNow = (): number | undefined => (window.history.state as { idx?: number } | null)?.idx;

/**
 * Sets the direction when a navigation commits, which is when React Router starts the view transition,
 * so a slow lazy route cannot outlive it and every navigation decides its own direction.
 */
export function followNavDirection(router: { state: NavState; subscribe: (fn: (state: NavState) => void) => unknown }) {
  let key = router.state.location.key;
  let index = indexNow() ?? 0;
  router.subscribe((state) => {
    if (state.navigation.state !== "idle" || state.location.key === key) return;
    const next = indexNow() ?? index;
    const back = state.historyAction === "POP" ? next < index : backPending;
    if (back) document.documentElement.dataset.navDir = "back";
    else delete document.documentElement.dataset.navDir;
    key = state.location.key;
    index = next;
    backPending = false;
  });
}
