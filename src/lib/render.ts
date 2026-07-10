import type { ProcessedImage } from "./processImage";

export const UNFILLED_COLOR: [number, number, number] = [255, 255, 255];
export const BORDER_COLOR: [number, number, number] = [30, 30, 30];

/**
 * Renders the line-art canvas: fills each region with its user-chosen color
 * (or white if unfilled), draws borders on top, then draws the shared number
 * label at each region's anchor point (skipped once a region is filled, to
 * keep the finished picture clean — hoverable via `showNumbers`).
 */
export function renderCanvas(
  ctx: CanvasRenderingContext2D,
  processed: ProcessedImage,
  userColors: Map<number, [number, number, number]>,
  showNumbers: boolean,
) {
  const { width, height, result } = processed;
  const { regionOfPixel, isBorder, regions } = result;
  const imageData = ctx.createImageData(width, height);
  const data = imageData.data;

  const regionColor = new Array<[number, number, number] | null>(regions.length);
  for (const region of regions) {
    regionColor[region.id] = userColors.get(region.number) ?? null;
  }

  for (let p = 0; p < width * height; p++) {
    const o = p * 4;
    if (isBorder[p]) {
      data[o] = BORDER_COLOR[0];
      data[o + 1] = BORDER_COLOR[1];
      data[o + 2] = BORDER_COLOR[2];
      data[o + 3] = 255;
      continue;
    }
    const r = regionOfPixel[p];
    const color = regionColor[r] ?? UNFILLED_COLOR;
    data[o] = color[0];
    data[o + 1] = color[1];
    data[o + 2] = color[2];
    data[o + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);

  if (!showNumbers) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const region of regions) {
    if (region.size < 20) continue;
    const filled = userColors.has(region.number);
    if (filled) continue;
    const fontSize = Math.max(9, Math.min(18, Math.round(Math.sqrt(region.size) * 0.6)));
    ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
    ctx.fillStyle = "#1a1a1a";
    ctx.fillText(String(region.number), region.centroidX, region.centroidY);
  }
  ctx.restore();
}

export function hitTestRegionNumber(
  processed: ProcessedImage,
  pixelX: number,
  pixelY: number,
): number | null {
  const { width, height, result } = processed;
  const x = Math.floor(pixelX);
  const y = Math.floor(pixelY);
  if (x < 0 || y < 0 || x >= width || y >= height) return null;
  const p = y * width + x;
  const regionId = result.regionOfPixel[p];
  const region = result.regions[regionId];
  return region ? region.number : null;
}
