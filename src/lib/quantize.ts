// K-means color quantization over RGB pixel data.

export interface QuantizeResult {
  labels: Int32Array; // per-pixel palette index, length = width*height
  palette: [number, number, number][]; // RGB colors
}

function distSq(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
}

/**
 * Quantizes RGBA image data down to `k` representative colors using k-means,
 * fit on a random sample for speed and then applied to every pixel.
 */
export function quantizeColors(
  data: Uint8ClampedArray,
  pixelCount: number,
  k: number,
  sampleSize = 20000,
  maxIterations = 12,
): QuantizeResult {
  const samples: [number, number, number][] = [];
  const step = Math.max(1, Math.floor(pixelCount / sampleSize));
  for (let i = 0; i < pixelCount; i += step) {
    const o = i * 4;
    samples.push([data[o], data[o + 1], data[o + 2]]);
  }

  // k-means++ style init: pick spread-out starting centroids.
  const centroids: [number, number, number][] = [];
  centroids.push(samples[Math.floor(Math.random() * samples.length)]);
  while (centroids.length < k && centroids.length < samples.length) {
    let bestSample = samples[0];
    let bestDist = -1;
    for (let s = 0; s < samples.length; s += 7) {
      const sample = samples[s];
      let minDist = Infinity;
      for (const c of centroids) {
        const d = distSq(sample, c);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestDist) {
        bestDist = minDist;
        bestSample = sample;
      }
    }
    centroids.push(bestSample);
  }

  const assignments = new Int32Array(samples.length);
  for (let iter = 0; iter < maxIterations; iter++) {
    let changed = false;
    for (let i = 0; i < samples.length; i++) {
      let best = 0;
      let bestDist = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = distSq(samples[i], centroids[c]);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
      if (assignments[i] !== best) {
        assignments[i] = best;
        changed = true;
      }
    }

    const sums = centroids.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < samples.length; i++) {
      const c = assignments[i];
      sums[c][0] += samples[i][0];
      sums[c][1] += samples[i][1];
      sums[c][2] += samples[i][2];
      sums[c][3] += 1;
    }
    for (let c = 0; c < centroids.length; c++) {
      if (sums[c][3] > 0) {
        centroids[c] = [
          Math.round(sums[c][0] / sums[c][3]),
          Math.round(sums[c][1] / sums[c][3]),
          Math.round(sums[c][2] / sums[c][3]),
        ];
      }
    }
    if (!changed) break;
  }

  const labels = new Int32Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const o = i * 4;
    const pixel: [number, number, number] = [data[o], data[o + 1], data[o + 2]];
    let best = 0;
    let bestDist = Infinity;
    for (let c = 0; c < centroids.length; c++) {
      const d = distSq(pixel, centroids[c]);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    labels[i] = best;
  }

  return { labels, palette: centroids };
}
