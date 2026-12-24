import type { OhlcvBar } from "@/lib/types";
import type { VolumeProfile } from "@/lib/charts/volume-profile";

export type VolumeProfileRequest = {
  id: number;
  bars: OhlcvBar[];
  bucketCount: number;
};

export type VolumeProfileResponse = {
  id: number;
  profile: VolumeProfile;
};
