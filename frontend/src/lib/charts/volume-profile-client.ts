/**
 * Client facade for volume-profile Worker (sync fallback on any failure).
 */
"use client";

import {
  buildVolumeProfile,
  type VolumeProfile,
} from "@/lib/charts/volume-profile";
import type { OhlcvBar } from "@/lib/types";
import type {
  VolumeProfileRequest,
  VolumeProfileResponse,
} from "@/lib/charts/volume-profile-protocol";

const DEFAULT_TIMEOUT_MS = 1500;

type Pending = {
  bars: OhlcvBar[];
  bucketCount: number;
  resolve: (profile: VolumeProfile) => void;
  timer: ReturnType<typeof setTimeout>;
};

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();

function syncBuild(bars: OhlcvBar[], bucketCount: number): VolumeProfile {
  return buildVolumeProfile(bars, bucketCount);
}

function settleAllSync() {
  for (const [, entry] of pending) {
    clearTimeout(entry.timer);
    entry.resolve(syncBuild(entry.bars, entry.bucketCount));
  }
  pending.clear();
}

function discardWorker() {
  if (!worker) return;
  worker.onmessage = null;
  worker.onerror = null;
  worker.terminate();
  worker = null;
}

function getWorker(): Worker | null {
  if (worker) return worker;
  if (typeof window === "undefined" || typeof Worker === "undefined") {
    return null;
  }
  try {
    const instance = new Worker(
      new URL("./volume-profile.worker.ts", import.meta.url),
      { type: "module" },
    );
    instance.onmessage = (event: MessageEvent<VolumeProfileResponse>) => {
      const { id, profile } = event.data;
      const entry = pending.get(id);
      if (!entry) return;
      clearTimeout(entry.timer);
      pending.delete(id);
      entry.resolve(profile);
    };
    instance.onerror = () => {
      discardWorker();
      settleAllSync();
    };
    worker = instance;
    return instance;
  } catch {
    return null;
  }
}

/** Build VP off the main thread when possible; always resolves. */
export function buildVolumeProfileAsync(
  bars: OhlcvBar[],
  bucketCount = 40,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<VolumeProfile> {
  const w = getWorker();
  if (!w) return Promise.resolve(syncBuild(bars, bucketCount));

  return new Promise((resolve) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      resolve(syncBuild(bars, bucketCount));
    }, timeoutMs);
    pending.set(id, { bars, bucketCount, resolve, timer });
    const msg: VolumeProfileRequest = { id, bars, bucketCount };
    try {
      w.postMessage(msg);
    } catch {
      clearTimeout(timer);
      pending.delete(id);
      resolve(syncBuild(bars, bucketCount));
    }
  });
}
