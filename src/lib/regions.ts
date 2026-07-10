// Connected-component labeling, small-region merging, border extraction,
// and number assignment for the paint-by-numbers pipeline.

export interface RegionInfo {
  id: number; // final (post-merge) region id
  colorIndex: number; // palette index this region is filled with
  number: number; // displayed number (shared across regions of the same color)
  size: number;
  centroidX: number;
  centroidY: number;
}

export interface RegionResult {
  regionOfPixel: Int32Array; // length width*height, final region id per pixel
  isBorder: Uint8Array; // length width*height, 1 if pixel sits on a region boundary
  regions: RegionInfo[];
  numberToColor: Map<number, [number, number, number]>;
}

class UnionFind {
  parent: Int32Array;
  constructor(n: number) {
    this.parent = new Int32Array(n);
    for (let i = 0; i < n; i++) this.parent[i] = i;
  }
  find(x: number): number {
    while (this.parent[x] !== x) {
      this.parent[x] = this.parent[this.parent[x]];
      x = this.parent[x];
    }
    return x;
  }
  union(a: number, b: number) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[ra] = rb;
  }
}

/**
 * Labels 4-connected components of identical `colorLabels`, merges components
 * smaller than `minRegionSize` into their largest-bordering neighbor, and
 * derives borders + per-region centroids + shared numbering by color.
 */
export function buildRegions(
  colorLabels: Int32Array,
  width: number,
  height: number,
  palette: [number, number, number][],
  minRegionSize: number,
): RegionResult {
  const pixelCount = width * height;
  const componentOfPixel = new Int32Array(pixelCount).fill(-1);
  const componentColor: number[] = [];
  const componentSize: number[] = [];

  // Iterative flood fill (4-connectivity) to find raw connected components.
  const stack = new Int32Array(pixelCount);
  for (let start = 0; start < pixelCount; start++) {
    if (componentOfPixel[start] !== -1) continue;
    const color = colorLabels[start];
    const compId = componentColor.length;
    let sp = 0;
    stack[sp++] = start;
    componentOfPixel[start] = compId;
    let size = 0;
    while (sp > 0) {
      const p = stack[--sp];
      size++;
      const x = p % width;
      const y = (p - x) / width;
      // 4-neighbors
      if (x > 0) {
        const n = p - 1;
        if (componentOfPixel[n] === -1 && colorLabels[n] === color) {
          componentOfPixel[n] = compId;
          stack[sp++] = n;
        }
      }
      if (x < width - 1) {
        const n = p + 1;
        if (componentOfPixel[n] === -1 && colorLabels[n] === color) {
          componentOfPixel[n] = compId;
          stack[sp++] = n;
        }
      }
      if (y > 0) {
        const n = p - width;
        if (componentOfPixel[n] === -1 && colorLabels[n] === color) {
          componentOfPixel[n] = compId;
          stack[sp++] = n;
        }
      }
      if (y < height - 1) {
        const n = p + width;
        if (componentOfPixel[n] === -1 && colorLabels[n] === color) {
          componentOfPixel[n] = compId;
          stack[sp++] = n;
        }
      }
    }
    componentColor.push(color);
    componentSize.push(size);
  }

  const numComponents = componentColor.length;

  // Adjacency: shared boundary length between neighboring components.
  const adjacency = new Map<number, Map<number, number>>();
  const addAdjacency = (a: number, b: number) => {
    if (a === b) return;
    let m = adjacency.get(a);
    if (!m) {
      m = new Map();
      adjacency.set(a, m);
    }
    m.set(b, (m.get(b) ?? 0) + 1);
  };
  for (let p = 0; p < pixelCount; p++) {
    const x = p % width;
    const y = (p - x) / width;
    const c = componentOfPixel[p];
    if (x < width - 1) {
      const n = p + 1;
      const cn = componentOfPixel[n];
      if (cn !== c) {
        addAdjacency(c, cn);
        addAdjacency(cn, c);
      }
    }
    if (y < height - 1) {
      const n = p + width;
      const cn = componentOfPixel[n];
      if (cn !== c) {
        addAdjacency(c, cn);
        addAdjacency(cn, c);
      }
    }
  }

  // Merge small components into their most-shared-border neighbor,
  // smallest first, using union-find. Re-evaluated sizes come from the
  // original componentSize (good enough heuristic for iterative shrinking).
  const uf = new UnionFind(numComponents);
  const order = Array.from({ length: numComponents }, (_, i) => i).sort(
    (a, b) => componentSize[a] - componentSize[b],
  );
  for (const compId of order) {
    if (componentSize[compId] >= minRegionSize) continue;
    const neighbors = adjacency.get(compId);
    if (!neighbors || neighbors.size === 0) continue;
    let bestNeighbor = -1;
    let bestShared = -1;
    for (const [neighborId, shared] of neighbors) {
      if (uf.find(neighborId) === uf.find(compId)) continue;
      if (shared > bestShared) {
        bestShared = shared;
        bestNeighbor = neighborId;
      }
    }
    if (bestNeighbor !== -1) {
      uf.union(compId, bestNeighbor);
    }
  }

  // Map union-find roots to compact final region ids, taking the color of
  // the largest original component in each group (so merges look natural).
  const rootLargestSize = new Map<number, number>();
  const rootColor = new Map<number, number>();
  for (let c = 0; c < numComponents; c++) {
    const root = uf.find(c);
    const cur = rootLargestSize.get(root) ?? -1;
    if (componentSize[c] > cur) {
      rootLargestSize.set(root, componentSize[c]);
      rootColor.set(root, componentColor[c]);
    }
  }

  const rootToFinalId = new Map<number, number>();
  let finalCount = 0;
  for (let c = 0; c < numComponents; c++) {
    const root = uf.find(c);
    if (!rootToFinalId.has(root)) {
      rootToFinalId.set(root, finalCount++);
    }
  }

  const regionOfPixel = new Int32Array(pixelCount);
  const finalColorIndex = new Int32Array(finalCount);
  const finalSize = new Float64Array(finalCount);
  const finalSumX = new Float64Array(finalCount);
  const finalSumY = new Float64Array(finalCount);
  for (let i = 0; i < finalCount; i++) {
    finalColorIndex[i] = -1;
  }
  for (let root of rootToFinalId.keys()) {
    const finalId = rootToFinalId.get(root)!;
    finalColorIndex[finalId] = rootColor.get(root)!;
  }

  for (let p = 0; p < pixelCount; p++) {
    const comp = componentOfPixel[p];
    const root = uf.find(comp);
    const finalId = rootToFinalId.get(root)!;
    regionOfPixel[p] = finalId;
    const x = p % width;
    const y = (p - x) / width;
    finalSize[finalId]++;
    finalSumX[finalId] += x;
    finalSumY[finalId] += y;
  }

  // Borders: any pixel with a differently-labeled 4-neighbor.
  const isBorder = new Uint8Array(pixelCount);
  for (let p = 0; p < pixelCount; p++) {
    const x = p % width;
    const y = (p - x) / width;
    const r = regionOfPixel[p];
    let border = false;
    if (x > 0 && regionOfPixel[p - 1] !== r) border = true;
    if (!border && x < width - 1 && regionOfPixel[p + 1] !== r) border = true;
    if (!border && y > 0 && regionOfPixel[p - width] !== r) border = true;
    if (!border && y < height - 1 && regionOfPixel[p + width] !== r) border = true;
    isBorder[p] = border ? 1 : 0;
  }

  // Approximate "pole of inaccessibility" per region via multi-source BFS
  // distance transform from border pixels, propagated only within a
  // region's own pixels. This anchors number labels well inside crescent or
  // ring-shaped regions (common in anime hair/eye highlights), where a
  // plain centroid could land outside the region or on a border line.
  const distance = new Int32Array(pixelCount).fill(-1);
  const bfsQueue = new Int32Array(pixelCount);
  let qHead = 0;
  let qTail = 0;
  for (let p = 0; p < pixelCount; p++) {
    if (isBorder[p]) {
      distance[p] = 0;
      bfsQueue[qTail++] = p;
    }
  }
  while (qHead < qTail) {
    const p = bfsQueue[qHead++];
    const x = p % width;
    const y = (p - x) / width;
    const r = regionOfPixel[p];
    const d = distance[p] + 1;
    if (x > 0) {
      const n = p - 1;
      if (distance[n] === -1 && regionOfPixel[n] === r) {
        distance[n] = d;
        bfsQueue[qTail++] = n;
      }
    }
    if (x < width - 1) {
      const n = p + 1;
      if (distance[n] === -1 && regionOfPixel[n] === r) {
        distance[n] = d;
        bfsQueue[qTail++] = n;
      }
    }
    if (y > 0) {
      const n = p - width;
      if (distance[n] === -1 && regionOfPixel[n] === r) {
        distance[n] = d;
        bfsQueue[qTail++] = n;
      }
    }
    if (y < height - 1) {
      const n = p + width;
      if (distance[n] === -1 && regionOfPixel[n] === r) {
        distance[n] = d;
        bfsQueue[qTail++] = n;
      }
    }
  }
  const anchorBestDist = new Int32Array(finalCount).fill(-1);
  const anchorX = new Float64Array(finalCount);
  const anchorY = new Float64Array(finalCount);
  for (let p = 0; p < pixelCount; p++) {
    const r = regionOfPixel[p];
    if (distance[p] > anchorBestDist[r]) {
      anchorBestDist[r] = distance[p];
      const x = p % width;
      const y = (p - x) / width;
      anchorX[r] = x;
      anchorY[r] = y;
    }
  }

  // Assign shared numbers per color index, ordered by descending luminance
  // (lighter colors get lower numbers, a fairly stable/intuitive ordering).
  const usedColorIndices = Array.from(new Set(Array.from(finalColorIndex)));
  const luminance = (c: [number, number, number]) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  usedColorIndices.sort((a, b) => luminance(palette[b]) - luminance(palette[a]));
  const colorIndexToNumber = new Map<number, number>();
  usedColorIndices.forEach((colorIdx, i) => colorIndexToNumber.set(colorIdx, i + 1));

  const regions: RegionInfo[] = [];
  for (let finalId = 0; finalId < finalCount; finalId++) {
    const size = finalSize[finalId];
    const colorIndex = finalColorIndex[finalId];
    regions.push({
      id: finalId,
      colorIndex,
      number: colorIndexToNumber.get(colorIndex)!,
      size,
      centroidX: anchorBestDist[finalId] >= 0 ? anchorX[finalId] : finalSumX[finalId] / size,
      centroidY: anchorBestDist[finalId] >= 0 ? anchorY[finalId] : finalSumY[finalId] / size,
    });
  }

  const numberToColor = new Map<number, [number, number, number]>();
  for (const [colorIdx, num] of colorIndexToNumber) {
    numberToColor.set(num, palette[colorIdx]);
  }

  return { regionOfPixel, isBorder, regions, numberToColor };
}
