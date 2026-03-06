import type {
  DemoRunEvent,
  DiscoveredFlow,
  OtpRequest,
  RunSnapshot,
  RunStatus,
  SavedDemoScript,
} from "@/lib/types";

type Listener = (snapshot: RunSnapshot) => void;

interface RunRecord {
  snapshot: RunSnapshot;
  listeners: Set<Listener>;
  otpResolver?: (value: string) => void;
}

class RunStore {
  private records = new Map<string, RunRecord>();

  createRun(baseUrl: string): RunSnapshot {
    const runId = crypto.randomUUID();
    const now = new Date().toISOString();
    const snapshot: RunSnapshot = {
      runId,
      status: "queued",
      baseUrl,
      startedAt: now,
      updatedAt: now,
      events: [],
      discoveredFlows: [],
      savedScripts: [],
    };

    this.records.set(runId, {
      snapshot,
      listeners: new Set(),
    });

    return snapshot;
  }

  getSnapshot(runId: string): RunSnapshot | undefined {
    return this.records.get(runId)?.snapshot;
  }

  subscribe(runId: string, listener: Listener): (() => void) | undefined {
    const record = this.records.get(runId);
    if (!record) {
      return undefined;
    }

    record.listeners.add(listener);
    return () => {
      record.listeners.delete(listener);
    };
  }

  setStatus(runId: string, status: RunStatus): void {
    this.patch(runId, (snapshot) => {
      snapshot.status = status;
    });
  }

  addEvent(runId: string, event: Omit<DemoRunEvent, "id" | "timestamp">): void {
    this.patch(runId, (snapshot) => {
      snapshot.events.push({
        ...event,
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
      });
    });
  }

  setDiscoveredFlows(runId: string, flows: DiscoveredFlow[]): void {
    this.patch(runId, (snapshot) => {
      snapshot.discoveredFlows = flows;
    });
  }

  setSavedScripts(runId: string, savedScripts: SavedDemoScript[]): void {
    this.patch(runId, (snapshot) => {
      snapshot.savedScripts = savedScripts;
    });
  }

  setError(runId: string, error: string): void {
    this.patch(runId, (snapshot) => {
      snapshot.error = error;
      snapshot.status = "failed";
      snapshot.otpRequest = undefined;
    });
  }

  requestOtp(runId: string, request: OtpRequest): Promise<string> {
    const record = this.records.get(runId);
    if (!record) {
      throw new Error(`Unknown run: ${runId}`);
    }

    this.patch(runId, (snapshot) => {
      snapshot.status = "waiting_for_input";
      snapshot.otpRequest = request;
    });

    return new Promise<string>((resolve) => {
      record.otpResolver = (value: string) => {
        this.patch(runId, (snapshot) => {
          snapshot.status = "running";
          snapshot.otpRequest = undefined;
        });
        record.otpResolver = undefined;
        resolve(value);
      };
    });
  }

  resolveOtp(runId: string, value: string): boolean {
    const record = this.records.get(runId);
    if (!record?.otpResolver) {
      return false;
    }

    record.otpResolver(value);
    return true;
  }

  private patch(runId: string, updater: (snapshot: RunSnapshot) => void): void {
    const record = this.records.get(runId);
    if (!record) {
      throw new Error(`Unknown run: ${runId}`);
    }

    updater(record.snapshot);
    record.snapshot.updatedAt = new Date().toISOString();

    for (const listener of record.listeners) {
      listener(record.snapshot);
    }
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __agent2RunStore__: RunStore | undefined;
}

export const runStore = globalThis.__agent2RunStore__ ?? new RunStore();

if (!globalThis.__agent2RunStore__) {
  globalThis.__agent2RunStore__ = runStore;
}
