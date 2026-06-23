let criticalWork = false;
let extendHandler: (() => Promise<boolean>) | null = null;

export function setCriticalWorkActive(active: boolean) {
  criticalWork = active;
}

export function isCriticalWorkActive() {
  return criticalWork;
}

export function registerSessionExtendHandler(fn: (() => Promise<boolean>) | null) {
  extendHandler = fn;
}

export async function waitForSessionExtend(): Promise<boolean> {
  if (!extendHandler) return false;
  return extendHandler();
}
