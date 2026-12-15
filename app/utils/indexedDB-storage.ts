import { StateStorage } from "zustand/middleware";
import { get, set, del, clear } from "idb-keyval";
import { safeLocalStorage } from "./safe-storage";

const localStorage = safeLocalStorage();

// Metadata lives outside Zustand's state, so old snapshots still hydrate.
function revision(value: string | null) {
  if (!value) return -1;
  try {
    const record = JSON.parse(value);
    if (!record?.state) return -1;
    return Number(record.savedAt ?? record.state.lastUpdateTime) || 0;
  } catch {
    return -1;
  }
}

class IndexedDBStorage implements StateStorage {
  private writes = new Map<string, Promise<void>>();
  private blocked = new Set<string>();
  private clock = 0;
  private warned = false;
  private notify?: () => void;

  public onFailure(listener: () => void) {
    this.notify = listener;
    if (this.warned) listener();
    return () => { this.notify = undefined; };
  }

  private warn() {
    if (!this.warned) this.notify?.();
    this.warned = true;
  }

  public async flush(): Promise<void> {
    while (this.writes.size) await Promise.all([...this.writes.values()]);
  }

  public async getItem(name: string): Promise<string | null> {
    await this.writes.get(name);
    let primary: string | null = null;
    let backup: string | null = null;
    let failed = false;
    try {
      primary = (await get<string>(name)) ?? null;
    } catch {
      failed = true;
    }
    try {
      backup = localStorage.getItem(name);
    } catch {
      failed = true;
    }
    const a = revision(primary);
    const b = revision(backup);
    this.clock = Math.max(this.clock, a, b);
    // Do not overwrite an unreadable store with initial empty state.
    if (Math.max(a, b) < 0 && (failed || primary !== null || backup !== null)) {
      this.blocked.add(name);
      this.warn();
      return null;
    }
    this.blocked.delete(name);
    return b > a ? backup : primary;
  }

  public setItem(name: string, value: string): Promise<void> {
    const write = (this.writes.get(name) ?? Promise.resolve())
      .then(() => this.writeItem(name, value))
      .catch(() => this.warn());
    this.writes.set(name, write);
    void write.then(() => {
      if (this.writes.get(name) === write) this.writes.delete(name);
    });
    return write;
  }

  private async writeItem(name: string, value: string): Promise<void> {
    if (this.blocked.has(name) || !JSON.parse(value)?.state?._hasHydrated) return;
    this.clock = Math.max(Date.now(), this.clock + 1);
    const snapshot = value.replace(/^\s*\{/, '{"savedAt":' + this.clock + ',');
    try {
      await set(name, snapshot);
    } catch {
      localStorage.setItem(name, snapshot);
      if (localStorage.getItem(name) !== snapshot) this.warn();
      return;
    }
    // Remove only superseded backups, never a newer write from another tab.
    try {
      const backup = localStorage.getItem(name);
      if (backup && revision(backup) <= revision(snapshot)) localStorage.removeItem(name);
    } catch {
      // IndexedDB already holds the new state.
    }
  }

  public async removeItem(name: string): Promise<void> {
    await this.writes.get(name);
    this.blocked.delete(name);
    try {
      await del(name);
      localStorage.removeItem(name);
    } catch (error) {
      localStorage.removeItem(name);
    }
  }

  public async clear(): Promise<void> {
    await this.flush();
    this.blocked.clear();
    try {
      await clear();
      localStorage.clear();
    } catch (error) {
      localStorage.clear();
    }
  }
}

export const indexedDBStorage = new IndexedDBStorage();
