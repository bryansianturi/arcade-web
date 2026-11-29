/** Short notices (achievements) shown above every screen. */
export interface Toast {
  id: number;
  title: string;
  message: string;
}

const SECONDS = 3.2;
const MAX_VISIBLE = 4;
let nextId = 0;

export const toasts = $state<Toast[]>([]);

export function showToast(title: string, message: string): void {
  const id = nextId++;
  toasts.push({ id, title, message });
  if (toasts.length > MAX_VISIBLE) toasts.shift();
  setTimeout(() => {
    const at = toasts.findIndex((toast) => toast.id === id);
    if (at >= 0) toasts.splice(at, 1);
  }, SECONDS * 1000);
}
