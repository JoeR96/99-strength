/** The four-weekly mobility check, mirroring `A2S.Application.Mobility.MobilityCheckDto`. */

export interface SidePair {
  left: number | null;
  right: number | null;
}

/** Null where a test was skipped. */
export interface MobilityMeasurements {
  earToWallCm: number | null;
  hipFlexorDropCm: SidePair | null;
  oneLegBridgeSeconds: SidePair | null;
  kneeToWallCm: SidePair | null;
  deepSquatSeconds: number | null;
}

export interface MobilityCheckDto {
  date: string;
  results: MobilityMeasurements;
}
