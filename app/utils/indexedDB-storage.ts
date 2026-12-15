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
  // A failed read is not evidence that a backend is empty. Route writes
  // only to stores that were readable for this key until the next load.
  private skipPrimary = new Set<string>();
  private skipBackup = new Set<string>();

  public degraded(name: string) {
    return this.skipPrimary.has(name) || this.skipBackup.has(name);
  }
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
    if (typeof window === "undefined") return null;
    let primaryFailed = false;
    let backupFailed = false;
    try {
      primary = (await get<string>(name)) ?? null;
    } catch {
      primaryFailed = true;
    }
    try {
      // A denied localStorage getter must not be mistaken for an empty key.
      backup = window.localStorage.getItem(name);
    } catch {
      backupFailed = true;
    }
    const a = revision(primary);
    const b = revision(backup);
    this.clock = Math.max(this.clock, a, b);
    this.skipPrimary.delete(name);
    this.skipBackup.delete(name);
    if (primaryFailed || (primary !== null && a < 0)) this.skipPrimary.add(name);
    if (backupFailed || (backup !== null && b < 0)) this.skipBackup.add(name);
    if (this.skipPrimary.has(name) && this.skipBackup.has(name)) this.warn();
    if (Math.max(a, b) < 0) return null;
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
    if (!JSON.parse(value)?.state?._hasHydrated) return;
    this.clock = Math.max(Date.now(), this.clock + 1);
    const snapshot = value.replace(/^\s*\{/, '{"savedAt":' + this.clock + ',');
    let saved = false;
    if (!this.skipPrimary.has(name)) {
      try {
        await set(name, snapshot);
        saved = true;
      } catch {
        // Attempt the backup only if its initial read was safe.
      }
    }
    if (!saved) {
      if (this.skipBackup.has(name)) return this.warn();
      window.localStorage.setItem(name, snapshot);
      if (window.localStorage.getItem(name) !== snapshot) this.warn();
      return;
    }
    if (this.skipBackup.has(name)) return;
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
    this.skipPrimary.delete(name);
    this.skipBackup.delete(name);
    try {
      await del(name);
      localStorage.removeItem(name);
    } catch (error) {
      localStorage.removeItem(name);
    }
  }

  public async clear(): Promise<void> {
    await this.flush();
    this.skipPrimary.clear();
    this.skipBackup.clear();
    try {
      await clear();
      localStorage.clear();
    } catch (error) {
      localStorage.clear();
    }
  }
}

export const indexedDBStorage = new IndexedDBStorage();
