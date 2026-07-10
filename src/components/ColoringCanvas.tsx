import { useEffect, useRef } from "react";
import type { ProcessedImage } from "../lib/processImage";
import { hitTestRegionNumber, renderCanvas } from "../lib/render";

interface ColoringCanvasProps {
  processed: ProcessedImage;
  userColors: Map<number, [number, number, number]>;
  showNumbers: boolean;
  onRegionClick: (number: number) => void;
}

export function ColoringCanvas({
  processed,
  userColors,
  showNumbers,
  onRegionClick,
}: ColoringCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderCanvas(ctx, processed, userColors, showNumbers);
  }, [processed, userColors, showNumbers]);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    const number = hitTestRegionNumber(processed, x, y);
    if (number !== null) onRegionClick(number);
  };

  return (
    <canvas
      ref={canvasRef}
      width={processed.width}
      height={processed.height}
      onPointerDown={handlePointer}
      className="coloring-canvas"
    />
  );
}
