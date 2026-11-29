const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled)';

/** Move keyboard focus through the controls in `root`, for gamepads and arrow keys. */
export function moveFocus(root: ParentNode, step: 1 | -1): void {
  const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (item) => item.tabIndex >= 0 && item.checkVisibility(),
  );
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next =
    at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length;
  items[next]?.focus();
}

export function clickFocused(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.click();
}
