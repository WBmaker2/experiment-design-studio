const SHARED_PC_KEY = 'eds.sharedPc';

/**
 * Off by default: a personal PC stays signed in. When a teacher checks
 * "공용 PC", the Google session ends when the tab or window closes.
 */
export function isSharedPc(): boolean {
  try {
    return window.localStorage.getItem(SHARED_PC_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSharedPc(shared: boolean): void {
  try {
    if (shared) window.localStorage.setItem(SHARED_PC_KEY, '1');
    else window.localStorage.removeItem(SHARED_PC_KEY);
  } catch {
    // Storage may be unavailable. The choice still applies to this sign-in.
  }
}
