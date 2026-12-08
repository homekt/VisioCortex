/**
 * 程式名稱：engine.ts
 * 生成日期：2026-12-05
 * 生成時間：16:53
 * 程式用途：實作舒爾特方格（NxN 網格與五種幾何外框 Voronoi 變體圖型裁切）演算法與計分引擎
 */

import { Delaunay } from 'd3-delaunay';
import type { InputDevice, TrialRecord } from '../../core/types';

export type VoronoiShape =
  | 'circle'
  | 'hexagon'
  | 'octagon'
  | 'diamond'
  | 'square_voronoi';

export type VoronoiCount = 16 | 25 | 36 | 49;

export type SchulteShuffleMode = 'none' | 'all' | 'unclicked';

export type SchulteVariant =
  | 'grid_3x3'
  | 'grid_4x4'
  | 'grid_5x5'
  | 'grid_6x6'
  | 'grid_7x7'
  | 'grid_8x8'
  | 'grid_9x9'
  | `${VoronoiShape}_${VoronoiCount}`;

export interface Point2D {
  x: number;
  y: number;
}

export interface VoronoiCell {
  number: number;
  seed: Point2D;
  centroid: Point2D;
  polygon: Point2D[];
  isAnchor: boolean;
}

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

export function generateGridBoard(n: number, rng: () => number = Math.random): number[] {
  if (n < 3 || n > 9) {
    throw new Error(`Grid size n must be between 3 and 9, got ${n}`);
  }
  const nums = Array.from({ length: n * n }, (_, i) => i + 1);
  return shuffleArray(nums, rng);
}

/** Reorders board numbers according to the active post-hit shuffle policy. */
export function shuffleGridBoard(
  numbers: readonly number[],
  nextExpected: number,
  mode: SchulteShuffleMode,
  rng: () => number = Math.random,
): number[] {
  if (mode === 'none') return [...numbers];
  if (mode === 'all') return shuffleArray(numbers, rng);
  const result = [...numbers];
  const unclickedIndices: number[] = [];
  const unclickedValues: number[] = [];
  for (let i = 0; i < result.length; i++) {
    if (result[i]! >= nextExpected) {
      unclickedIndices.push(i);
      unclickedValues.push(result[i]!);
    }
  }
  const shuffled = shuffleArray(unclickedValues, rng);
  for (let i = 0; i < unclickedIndices.length; i++) {
    result[unclickedIndices[i]!] = shuffled[i]!;
  }
  return result;
}

/** Reorders Voronoi cell numbers while preserving polygon geometry. */
export function shuffleVoronoiCells(
  cells: readonly VoronoiCell[],
  nextExpected: number,
  mode: SchulteShuffleMode,
  rng: () => number = Math.random,
): VoronoiCell[] {
  if (mode === 'none') return [...cells];
  const shuffledNumbers = shuffleGridBoard(
    cells.map((c) => c.number),
    nextExpected,
    mode,
    rng,
  );
  return cells.map((cell, i) => ({
    ...cell,
    number: shuffledNumbers[i]!,
    isAnchor: shuffledNumbers[i] === 1,
  }));
}

function clipPolygonHalfPlane(
  poly: readonly Point2D[],
  a: Point2D,
  b: Point2D,
): Point2D[] {
  if (poly.length === 0) return [];
  const output: Point2D[] = [];

  const isInside = (p: Point2D): boolean =>
    (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= -1e-9;

  const intersect = (p1: Point2D, p2: Point2D): Point2D => {
    const dx1 = p2.x - p1.x;
    const dy1 = p2.y - p1.y;
    const dx2 = b.x - a.x;
    const dy2 = b.y - a.y;
    const denom = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(denom) < 1e-12) return p1;
    const t = ((a.x - p1.x) * dy2 - (a.y - p1.y) * dx2) / denom;
    return {
      x: p1.x + t * dx1,
      y: p1.y + t * dy1,
    };
  };

  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i]!;
    const prev = poly[(i + poly.length - 1) % poly.length]!;
    const currIn = isInside(curr);
    const prevIn = isInside(prev);

    if (currIn) {
      if (!prevIn) {
        output.push(intersect(prev, curr));
      }
      output.push(curr);
    } else if (prevIn) {
      output.push(intersect(prev, curr));
    }
  }
  return output;
}

export function getVoronoiBoundaryPolygon(
  shape: VoronoiShape,
  radius = 250,
): Point2D[] {
  if (shape === 'circle') {
    return Array.from({ length: 64 }, (_, i) => {
      const theta = (2 * Math.PI * i) / 64;
      return { x: radius * Math.cos(theta), y: radius * Math.sin(theta) };
    });
  }
  if (shape === 'hexagon') {
    return Array.from({ length: 6 }, (_, i) => {
      const theta = (i * Math.PI) / 3;
      return { x: radius * Math.cos(theta), y: radius * Math.sin(theta) };
    });
  }
  if (shape === 'octagon') {
    return Array.from({ length: 8 }, (_, i) => {
      const theta = ((i + 0.5) * Math.PI) / 4;
      return { x: radius * Math.cos(theta), y: radius * Math.sin(theta) };
    });
  }
  if (shape === 'diamond') {
    return [
      { x: radius, y: 0 },
      { x: 0, y: radius },
      { x: -radius, y: 0 },
      { x: 0, y: -radius },
    ];
  }
  // square_voronoi
  const s = radius * 0.92;
  return [
    { x: -s, y: -s },
    { x: s, y: -s },
    { x: s, y: s },
    { x: -s, y: s },
  ];
}

export function clipPolygonToBoundary(
  poly: readonly Point2D[],
  boundary: readonly Point2D[],
): Point2D[] {
  let clipped = [...poly];
  for (let i = 0; i < boundary.length; i++) {
    const a = boundary[i]!;
    const b = boundary[(i + 1) % boundary.length]!;
    clipped = clipPolygonHalfPlane(clipped, a, b);
    if (clipped.length === 0) break;
  }
  return clipped;
}

export function clipPolygonToCircle(
  poly: readonly Point2D[],
  radius: number,
  segments = 64,
): Point2D[] {
  const boundary = Array.from({ length: segments }, (_, i) => {
    const theta = (2 * Math.PI * i) / segments;
    return { x: radius * Math.cos(theta), y: radius * Math.sin(theta) };
  });
  return clipPolygonToBoundary(poly, boundary);
}

function pointInConvexPolygon(pt: Point2D, boundary: readonly Point2D[]): boolean {
  for (let i = 0; i < boundary.length; i++) {
    const a = boundary[i]!;
    const b = boundary[(i + 1) % boundary.length]!;
    if ((b.x - a.x) * (pt.y - a.y) - (b.y - a.y) * (pt.x - a.x) < -1e-9) {
      return false;
    }
  }
  return true;
}

function maxRayRadiusInBoundary(theta: number, boundary: readonly Point2D[]): number {
  const dx = Math.cos(theta);
  const dy = Math.sin(theta);
  let maxT = Infinity;

  for (let i = 0; i < boundary.length; i++) {
    const a = boundary[i]!;
    const b = boundary[(i + 1) % boundary.length]!;
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const dirCross = ex * dy - ey * dx;
    if (dirCross < -1e-12) {
      const originCross = ex * -a.y - ey * -a.x;
      const t = originCross / -dirCross;
      if (t < maxT) maxT = t;
    }
  }
  return Number.isFinite(maxT) ? maxT : 0;
}

export function polygonAreaAndCentroid(poly: readonly Point2D[]): {
  area: number;
  centroid: Point2D;
} {
  if (poly.length < 3) {
    return { area: 0, centroid: { x: 0, y: 0 } };
  }
  let signedArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i]!;
    const p1 = poly[(i + 1) % poly.length]!;
    const cross = p0.x * p1.y - p1.x * p0.y;
    signedArea += cross;
    cx += (p0.x + p1.x) * cross;
    cy += (p0.y + p1.y) * cross;
  }
  signedArea *= 0.5;
  if (Math.abs(signedArea) < 1e-9) {
    const avgX = poly.reduce((s, p) => s + p.x, 0) / poly.length;
    const avgY = poly.reduce((s, p) => s + p.y, 0) / poly.length;
    return { area: 0, centroid: { x: avgX, y: avgY } };
  }
  return {
    area: Math.abs(signedArea),
    centroid: {
      x: cx / (6 * signedArea),
      y: cy / (6 * signedArea),
    },
  };
}

export function generateVoronoiBoard(
  shape: VoronoiShape,
  k: VoronoiCount,
  radius = 250,
  rng: () => number = Math.random,
): { boundary: Point2D[]; cells: VoronoiCell[] } {
  const boundary = getVoronoiBoundaryPolygon(shape, radius);
  const shrunkBoundary = boundary.map((p) => ({ x: p.x * 0.88, y: p.y * 0.88 }));
  const { area: boundaryArea } = polygonAreaAndCentroid(boundary);
  const minDist = 0.85 * Math.sqrt(boundaryArea / k);

  let seeds: Point2D[] = [{ x: 0, y: 0 }];

  // Concentric ring counts summing to k - 1
  const ringCounts: number[] =
    k === 16 ? [5, 10] : k === 25 ? [8, 16] : k === 36 ? [7, 13, 15] : [8, 16, 24];

  const ringCountTotal = ringCounts.length;
  for (let rIdx = 0; rIdx < ringCountTotal; rIdx++) {
    const count = ringCounts[rIdx]!;
    const ringFraction = ((rIdx + 1) / (ringCountTotal + 0.35)) * 0.94;
    const angleOffset = rng() * Math.PI * 2;

    for (let j = 0; j < count; j++) {
      const baseAngle = angleOffset + (2 * Math.PI * j) / count;
      let chosen: Point2D | null = null;

      for (let attempt = 0; attempt < 120; attempt++) {
        const angleJitter = (rng() - 0.5) * ((2 * Math.PI) / count) * 0.4;
        const aa = baseAngle + angleJitter;
        const maxR = maxRayRadiusInBoundary(aa, shrunkBoundary);
        const radialJitter = (rng() - 0.5) * (maxR / (ringCountTotal * 3));
        const rr = Math.min(maxR, Math.max(minDist * 0.9, maxR * ringFraction + radialJitter));
        const cand = { x: rr * Math.cos(aa), y: rr * Math.sin(aa) };

        if (!pointInConvexPolygon(cand, shrunkBoundary)) continue;

        const threshold = attempt < 80 ? minDist : minDist * 0.72;
        let ok = true;
        for (const s of seeds) {
          if (Math.hypot(cand.x - s.x, cand.y - s.y) < threshold) {
            ok = false;
            break;
          }
        }
        if (ok) {
          chosen = cand;
          break;
        }
      }

      if (!chosen) {
        // Rejection sampling fallback anywhere inside shrunkBoundary
        for (let attempt = 0; attempt < 200; attempt++) {
          const cand = {
            x: (rng() * 2 - 1) * radius * 0.88,
            y: (rng() * 2 - 1) * radius * 0.88,
          };
          if (!pointInConvexPolygon(cand, shrunkBoundary)) continue;
          const threshold = attempt < 120 ? minDist * 0.7 : minDist * 0.45;
          let ok = true;
          for (const s of seeds) {
            if (Math.hypot(cand.x - s.x, cand.y - s.y) < threshold) {
              ok = false;
              break;
            }
          }
          if (ok) {
            chosen = cand;
            break;
          }
        }
      }

      if (!chosen) {
        const fallbackR = maxRayRadiusInBoundary(baseAngle, shrunkBoundary) * ringFraction;
        chosen = {
          x: fallbackR * Math.cos(baseAngle),
          y: fallbackR * Math.sin(baseAngle),
        };
      }

      seeds.push(chosen);
    }
  }

  // 1 lightweight Lloyd relaxation pass on outer seeds while keeping center anchor locked at (0, 0)
  const preDelaunay = Delaunay.from(
    seeds,
    (p) => p.x,
    (p) => p.y,
  );
  const preVoronoi = preDelaunay.voronoi([
    -radius * 1.4,
    -radius * 1.4,
    radius * 1.4,
    radius * 1.4,
  ]);
  const relaxedSeeds: Point2D[] = [{ x: 0, y: 0 }];
  for (let i = 1; i < seeds.length; i++) {
    const rawPoly = preVoronoi.cellPolygon(i);
    if (rawPoly && rawPoly.length >= 3) {
      const openPoly = rawPoly.slice(0, -1).map(([x, y]) => ({ x, y }));
      const clipped = clipPolygonToBoundary(openPoly, boundary);
      if (clipped.length >= 3) {
        const { centroid } = polygonAreaAndCentroid(clipped);
        if (pointInConvexPolygon(centroid, shrunkBoundary)) {
          relaxedSeeds.push(centroid);
          continue;
        }
      }
    }
    relaxedSeeds.push(seeds[i]!);
  }
  seeds = relaxedSeeds;

  const delaunay = Delaunay.from(
    seeds,
    (p) => p.x,
    (p) => p.y,
  );
  const voronoi = delaunay.voronoi([
    -radius * 1.4,
    -radius * 1.4,
    radius * 1.4,
    radius * 1.4,
  ]);

  const outerNumbers = shuffleArray(
    Array.from({ length: k - 1 }, (_, i) => i + 2),
    rng,
  );

  const cells: VoronoiCell[] = [];
  for (let i = 0; i < seeds.length; i++) {
    const rawPoly = voronoi.cellPolygon(i);
    if (!rawPoly || rawPoly.length < 3) {
      throw new Error(`Voronoi cell ${i} failed to generate polygon`);
    }
    const openPoly: Point2D[] = rawPoly.slice(0, -1).map(([x, y]) => ({ x, y }));
    const clipped = clipPolygonToBoundary(openPoly, boundary);
    const { centroid } = polygonAreaAndCentroid(clipped);
    const num = i === 0 ? 1 : outerNumbers[i - 1]!;
    cells.push({
      number: num,
      seed: seeds[i]!,
      centroid: i === 0 ? { x: 0, y: 0 } : centroid,
      polygon: clipped,
      isAnchor: i === 0,
    });
  }

  return { boundary, cells };
}

export function generateCircleVoronoiBoard(
  k: 25 | 36 | 49,
  radius = 250,
  rng: () => number = Math.random,
): VoronoiCell[] {
  return generateVoronoiBoard('circle', k, radius, rng).cells;
}

export class SchulteSessionTracker {
  public readonly totalCount: number;
  private nextExpected = 1;
  private errorCount = 0;
  private trials: TrialRecord[] = [];
  private lastEventMs: number;
  private startMs: number;

  constructor(totalCount: number, startMs = 0) {
    this.totalCount = totalCount;
    this.startMs = startMs;
    this.lastEventMs = startMs;
  }

  public getNextExpected(): number {
    return this.nextExpected;
  }

  public getErrorCount(): number {
    return this.errorCount;
  }

  public getTrials(): TrialRecord[] {
    return this.trials;
  }

  public clickNumber(
    clickedNumber: number,
    inputDevice: InputDevice,
    elapsedRunningMs: number,
  ): { accepted: boolean; completed: boolean } {
    if (this.nextExpected > this.totalCount) {
      return { accepted: false, completed: true };
    }

    if (clickedNumber !== this.nextExpected) {
      this.errorCount += 1;
      return { accepted: false, completed: false };
    }

    const rt = Math.max(0, elapsedRunningMs - this.lastEventMs);
    this.lastEventMs = elapsedRunningMs;

    this.trials.push({
      trialIndex: this.trials.length,
      isScored: true,
      condition: `target_${this.nextExpected}`,
      stimulus: String(this.nextExpected),
      expectedResponse: String(this.nextExpected),
      actualResponse: String(clickedNumber),
      isCorrect: true,
      inputDevice,
      reactionTimeMs: rt,
      timestampOffsetMs: elapsedRunningMs - this.startMs,
    });

    this.nextExpected += 1;
    const completed = this.nextExpected > this.totalCount;
    return { accepted: true, completed };
  }
}
