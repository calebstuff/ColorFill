import { useCallback, useMemo, useRef, useState } from "react";
import "./App.css";
import { ColoringCanvas } from "./components/ColoringCanvas";
import { Controls } from "./components/Controls";
import { PaletteBar } from "./components/PaletteBar";
import { Uploader } from "./components/Uploader";
import { loadImageBitmapFromFile, processImage, type ProcessedImage } from "./lib/processImage";

const MAX_DIMENSION = 900;

function App() {
  const [imageBitmap, setImageBitmap] = useState<ImageBitmap | null>(null);
  const [processed, setProcessed] = useState<ProcessedImage | null>(null);
  const [numColors, setNumColors] = useState(16);
  const [detail, setDetail] = useState(0.7);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userColors, setUserColors] = useState<Map<number, [number, number, number]>>(new Map());
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [selectedColor, setSelectedColor] = useState("#ff6b81");
  const [showHints, setShowHints] = useState(false);
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  const runProcessing = useCallback(
    (bitmap: ImageBitmap, colors: number, det: number) => {
      setProcessing(true);
      setError(null);
      // Yield to the browser so the "Working…" state paints before the
      // (synchronous, CPU-bound) pipeline blocks the main thread.
      setTimeout(() => {
        try {
          const result = processImage(bitmap, {
            numColors: colors,
            detail: det,
            maxDimension: MAX_DIMENSION,
          });
          setProcessed(result);
          setUserColors(new Map());
          setSelectedNumber(null);
        } catch (err) {
          console.error(err);
          setError("Couldn't process that image. Try a different photo.");
        } finally {
          setProcessing(false);
        }
      }, 30);
    },
    [],
  );

  const handleFile = useCallback(
    async (file: File) => {
      try {
        setError(null);
        const bitmap = await loadImageBitmapFromFile(file);
        setImageBitmap(bitmap);
        runProcessing(bitmap, numColors, detail);
      } catch (err) {
        console.error(err);
        setError("Couldn't load that file as an image.");
      }
    },
    [numColors, detail, runProcessing],
  );

  const handleRegenerate = useCallback(() => {
    if (imageBitmap) runProcessing(imageBitmap, numColors, detail);
  }, [imageBitmap, numColors, detail, runProcessing]);

  const handleNewImage = useCallback(() => {
    setImageBitmap(null);
    setProcessed(null);
    setUserColors(new Map());
    setSelectedNumber(null);
  }, []);

  const handleRegionClick = useCallback(
    (number: number) => {
      setSelectedNumber(number);
      setUserColors((prev) => {
        const next = new Map(prev);
        const hex = selectedColor;
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        next.set(number, [r, g, b]);
        return next;
      });
    },
    [selectedColor],
  );

  const handleUseSuggested = useCallback(
    (number: number) => {
      if (!processed) return;
      const suggested = processed.result.numberToColor.get(number);
      if (!suggested) return;
      setUserColors((prev) => {
        const next = new Map(prev);
        next.set(number, suggested);
        return next;
      });
    },
    [processed],
  );

  const handleRevealAll = useCallback(() => {
    if (!processed) return;
    const next = new Map<number, [number, number, number]>();
    for (const [num, color] of processed.result.numberToColor) {
      next.set(num, color);
    }
    setUserColors(next);
  }, [processed]);

  const handleReset = useCallback(() => {
    setUserColors(new Map());
  }, []);

  const handleDownload = useCallback(() => {
    const canvas = canvasWrapRef.current?.querySelector("canvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "colorfill.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, []);

  const paletteEntries = useMemo(() => {
    if (!processed) return [];
    const entries = Array.from(processed.result.numberToColor.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([number, suggested]) => ({
        number,
        suggested,
        filled: userColors.get(number) ?? null,
      }));
    return entries;
  }, [processed, userColors]);

  return (
    <div className="app">
      <header className="app-header">
        <h1>ColorFill</h1>
        <p>Turn any photo into a numbered coloring page, then tap to fill it in.</p>
      </header>

      {error && <div className="error-banner">{error}</div>}

      {!processed && <Uploader onFile={handleFile} />}

      {processed && (
        <div className="workspace">
          <div className="canvas-column" ref={canvasWrapRef}>
            <ColoringCanvas
              processed={processed}
              userColors={userColors}
              showNumbers
              onRegionClick={handleRegionClick}
            />
          </div>
          <div className="side-column">
            <Controls
              numColors={numColors}
              detail={detail}
              onNumColorsChange={setNumColors}
              onDetailChange={setDetail}
              onRegenerate={handleRegenerate}
              onNewImage={handleNewImage}
              processing={processing}
            />
            <PaletteBar
              entries={paletteEntries}
              selectedNumber={selectedNumber}
              selectedColor={selectedColor}
              showHints={showHints}
              onSelectNumber={setSelectedNumber}
              onColorChange={setSelectedColor}
              onUseSuggested={handleUseSuggested}
              onToggleHints={() => setShowHints((v) => !v)}
              onRevealAll={handleRevealAll}
              onReset={handleReset}
              onDownload={handleDownload}
            />
            <p className="instructions">
              Tap a numbered area on the picture to fill it with the paint color above. Double-tap
              a number in the palette to auto-fill it with a suggested color.
            </p>
          </div>
        </div>
      )}

      {processing && <div className="processing-overlay">Generating line art…</div>}
    </div>
  );
}

export default App;
