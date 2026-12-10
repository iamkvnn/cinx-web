/** Ref callback that focuses an element when it mounts; its identity is stable, so a re-render never steals focus. */
export const focusOnMount = (el: HTMLElement | null) => el?.focus();
