/**
 * Browser Worker entry for local OHLCV volume / chip profile.
 * Keeps `buildVolumeProfile` off the symbol-page main thread when the rail mounts.
 */
import { buildVolumeProfile } from "@/lib/charts/volume-profile";
import type {
  VolumeProfileRequest,
  VolumeProfileResponse,
} from "@/lib/charts/volume-profile-protocol";

type WorkerScope = {
  onmessage: ((event: MessageEvent<VolumeProfileRequest>) => void) | null;
  postMessage: (message: VolumeProfileResponse) => void;
};

const scope = self as unknown as WorkerScope;

scope.onmessage = (event) => {
  const { id, bars, bucketCount } = event.data;
  const profile = buildVolumeProfile(bars, bucketCount);
  scope.postMessage({ id, profile });
};
