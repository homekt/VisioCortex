/**
 * 程式名稱：schulte.test.ts
 * 生成日期：2026-12-05
 * 生成時間：17:00
 * 程式用途：驗證舒爾特方格五種 Voronoi 變體圖型無重疊覆蓋、圓心錨點與 3x3 手算驗收測試
 */

import { describe, expect, it } from 'vitest';
import {
  generateCircleVoronoiBoard,
  generateGridBoard,
  generateVoronoiBoard,
  polygonAreaAndCentroid,
  SchulteSessionTracker,
  shuffleGridBoard,
  shuffleVoronoiCells,
  type Point2D,
  type VoronoiCount,
  type VoronoiShape,
} from './engine';

function pointInPolygon(pt: Point2D, poly: readonly Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]!.x;
    const yi = poly[i]!.y;
    const xj = poly[j]!.x;
    const yj = poly[j]!.y;
    const intersect =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

describe('Schulte Table Engine', () => {
  it('generates valid K=49 Voronoi polygons with cell 1 at origin and zero overlap', () => {
    const radius = 250;
    const cells = generateCircleVoronoiBoard(49, radius, () => 0.5);
    expect(cells).toHaveLength(49);

    const anchor = cells.find((c) => c.number === 1);
    expect(anchor).toBeDefined();
    expect(anchor!.seed).toEqual({ x: 0, y: 0 });
    expect(anchor!.centroid).toEqual({ x: 0, y: 0 });

    const totalArea = cells.reduce((sum, c) => sum + polygonAreaAndCentroid(c.polygon).area, 0);
    const circleArea = Math.PI * radius * radius;
    expect(totalArea).toBeGreaterThan(circleArea * 0.98);
    expect(totalArea).toBeLessThanOrEqual(circleArea * 1.005);

    for (let i = 0; i < cells.length; i++) {
      for (let j = 0; j < cells.length; j++) {
        if (i === j) continue;
        expect(pointInPolygon(cells[i]!.centroid, cells[j]!.polygon)).toBe(false);
      }
    }
  });

  it('generates valid Voronoi boards for all 5 geometric shapes and 16/25/36/49 counts', () => {
    const shapes: readonly VoronoiShape[] = [
      'circle',
      'hexagon',
      'octagon',
      'diamond',
      'square_voronoi',
    ];
    const counts: readonly VoronoiCount[] = [16, 25, 36, 49];

    let seed = 98765;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (const shape of shapes) {
      for (const k of counts) {
        const { boundary, cells } = generateVoronoiBoard(shape, k, 250, rng);
        expect(cells).toHaveLength(k);

        const anchor = cells.find((c) => c.number === 1);
        expect(anchor).toBeDefined();
        expect(anchor!.isAnchor).toBe(true);
        expect(anchor!.centroid).toEqual({ x: 0, y: 0 });

        const boundaryArea = polygonAreaAndCentroid(boundary).area;
        const totalArea = cells.reduce(
          (sum, c) => sum + polygonAreaAndCentroid(c.polygon).area,
          0,
        );
        expect(totalArea).toBeGreaterThan(boundaryArea * 0.98);
        expect(totalArea).toBeLessThanOrEqual(boundaryArea * 1.005);

        for (let i = 0; i < cells.length; i++) {
          for (let j = 0; j < cells.length; j++) {
            if (i === j) continue;
            expect(pointInPolygon(cells[i]!.centroid, cells[j]!.polygon)).toBe(false);
          }
        }
      }
    }
  });

  it('passes hand-calculated 3x3 acceptance matrix case (8500ms, 2 errors)', () => {
    const board = generateGridBoard(3);
    expect(board).toHaveLength(9);

    const tracker = new SchulteSessionTracker(9, 0);
    expect(tracker.clickNumber(5, 'mouse', 1200).accepted).toBe(false);
    expect(tracker.clickNumber(3, 'mouse', 2100).accepted).toBe(false);

    for (let k = 1; k <= 8; k++) {
      const res = tracker.clickNumber(k, 'mouse', k * 900);
      expect(res.accepted).toBe(true);
      expect(res.completed).toBe(false);
    }

    const finalRes = tracker.clickNumber(9, 'mouse', 8500);
    expect(finalRes.accepted).toBe(true);
    expect(finalRes.completed).toBe(true);
    expect(tracker.getErrorCount()).toBe(2);
    expect(tracker.getTrials()).toHaveLength(9);
    expect(tracker.getTrials()[8]!.timestampOffsetMs).toBe(8500);
  });

  it('supports none, unclicked-only, and full-board post-hit shuffle modes', () => {
    const initial = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    let seed = 12345;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    expect(shuffleGridBoard(initial, 4, 'none', rng)).toEqual(initial);

    const unclickedOnly = shuffleGridBoard(initial, 4, 'unclicked', rng);
    expect(unclickedOnly.slice(0, 3)).toEqual([1, 2, 3]);
    expect([...unclickedOnly].sort((a, b) => a - b)).toEqual(initial);
    expect(unclickedOnly).not.toEqual(initial);

    const allShuffled = shuffleGridBoard(initial, 4, 'all', rng);
    expect([...allShuffled].sort((a, b) => a - b)).toEqual(initial);
    expect(allShuffled.slice(0, 3)).not.toEqual([1, 2, 3]);

    const voronoi = generateVoronoiBoard('circle', 16, 250, rng);
    const shuffledVoronoi = shuffleVoronoiCells(voronoi.cells, 5, 'unclicked', rng);
    expect(shuffledVoronoi).toHaveLength(16);
    voronoi.cells.forEach((cell, idx) => {
      expect(shuffledVoronoi[idx]!.polygon).toEqual(cell.polygon);
      if (cell.number < 5) {
        expect(shuffledVoronoi[idx]!.number).toBe(cell.number);
      }
    });
  });
});
