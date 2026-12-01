/**
 * Designated Street View starting points (overrides).
 *
 * The project brief asks for specific starting points for NPAs 138, 21, 392 and 315. Those coordinates are not in
 * the repository yet, so these four entries are null.
 *
 * TEMPORARY (2026-11-30): while an entry is null, that NPA starts from its geographic centroid
 * (src/data/points.json), exactly like every other NPA, and its panorama chip reads "temporary start (centroid)".
 * As for all NPAs, a panorama is only shown if it lies inside the NPA's boundary.
 *
 * To apply the designated point when your teammate provides it, replace null with the exact coordinates and cite
 * the source; nothing else needs to change:
 *   138: { lat: 35.0000, lng: -80.0000, heading: 90, source: "<doc and section>" },
 */
export type StartPoint = { lat: number; lng: number; heading?: number; source: string };

export const DESIGNATED_START_POINTS: Record<number, StartPoint | null> = {
  138: null,
  21: null,
  392: null,
  315: null,
};
