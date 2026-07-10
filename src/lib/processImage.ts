import { quantizeColors } from "./quantize";
import { buildRegions, type RegionResult } from "./regions";

export interface ProcessedImage {
  width: number;
  height: number;
  result: RegionResult;
  palette: [number, number, number][];
}

export interface ProcessOptions {
  numColors: number; // how many distinct fill colors / numbers to generate
  detail: number; // 0..1, higher = keep smaller regions (less merging)
  maxDimension: number; // downscale cap for performance
}

export async function loadImageBitmapFromFile(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file);
}

function drawToCanvas(
  image: ImageBitmap,
  maxDimension: number,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  let { width, height } = image;
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  width = Math.max(1, Math.round(width * scale));
  height = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  ctx.drawImage(image, 0, 0, width, height);
  return { canvas, width, height };
}

/**
 * Full pipeline: downscale the source image, quantize its colors, label
 * connected regions, merge tiny ones away, and derive borders + numbering.
 */
export function processImage(image: ImageBitmap, options: ProcessOptions): ProcessedImage {
  const { canvas, width, height } = drawToCanvas(image, options.maxDimension);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const imageData = ctx.getImageData(0, 0, width, height);
  const pixelCount = width * height;

  // Slight blur pass to reduce speckle/noise before quantizing, which keeps
  // flat-shaded anime art clean without eating fine line detail too much.
  const smoothed = boxBlur(imageData.data, width, height);

  const { labels, palette } = quantizeColors(smoothed, pixelCount, options.numColors);

  // detail=0 -> aggressive merging (fewer, larger regions); detail=1 -> fine
  // detail. Scaled by absolute pixel budget rather than image area so small
  // but meaningful features (eyes, highlights) survive even on big photos.
  const minRegionSize = Math.max(6, Math.round(4 + (1 - options.detail) * 450));

  const result = buildRegions(labels, width, height, palette, minRegionSize);

  return { width, height, result, palette };
}

function boxBlur(data: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length);
  const radius = 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const o = (ny * width + nx) * 4;
          r += data[o];
          g += data[o + 1];
          b += data[o + 2];
          count++;
        }
      }
      const o = (y * width + x) * 4;
      out[o] = r / count;
      out[o + 1] = g / count;
      out[o + 2] = b / count;
      out[o + 3] = 255;
    }
  }
  return out;
}
