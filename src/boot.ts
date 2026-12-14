export interface HtmlBootController {
  isActive: () => boolean;
  setProgress: (pct: number) => void;
  complete: (immediate?: boolean) => void;
}

declare global {
  interface Window {
    __npBoot?: HtmlBootController;
  }
}

export function isBootLoadingActive(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.__npBoot?.isActive());
}

export function setBootProgress(pct: number): void {
  if (typeof window === 'undefined') return;
  window.__npBoot?.setProgress(pct);
}

export function completeBootLoader(immediate = false): void {
  if (typeof window === 'undefined') return;
  window.__npBoot?.complete(immediate);
}

export async function waitForFontsReady(timeoutMs = 350): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) return;
  await Promise.race([
    document.fonts.ready.then(() => undefined).catch(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}
