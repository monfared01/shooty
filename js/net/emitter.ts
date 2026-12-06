// Tiny typed event emitter. `E` maps event names to listener signatures.
export class Emitter<E extends { [K in keyof E]: (...args: never[]) => void }> {
  private readonly map = new Map<keyof E, Set<(...args: never[]) => void>>();

  on<K extends keyof E>(ev: K, fn: E[K]): () => void {
    let set = this.map.get(ev);
    if (!set) {
      set = new Set();
      this.map.set(ev, set);
    }
    set.add(fn);
    return () => {
      set.delete(fn);
    };
  }

  emit<K extends keyof E>(ev: K, ...args: Parameters<E[K]>): void {
    const set = this.map.get(ev);
    if (!set) return;
    for (const fn of [...set]) {
      try {
        (fn as (...a: Parameters<E[K]>) => void)(...args);
      } catch (e) {
        console.error('[net] listener error', e);
      }
    }
  }

  clear(): void {
    this.map.clear();
  }
}
