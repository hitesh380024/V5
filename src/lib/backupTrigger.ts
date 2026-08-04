/**
 * Tiny app-wide bus: the AppShell registers a debounced auto-backup handler,
 * and pages that mutate expense data call requestBackup() afterwards. Keeps
 * the wiring simple without prop drilling or a global store.
 */
let handler: (() => void) | null = null;

export function registerBackupTrigger(fn: () => void) {
  handler = fn;
}

export function requestBackup() {
  handler?.();
}
