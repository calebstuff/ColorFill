interface ControlsProps {
  numColors: number;
  detail: number;
  onNumColorsChange: (n: number) => void;
  onDetailChange: (n: number) => void;
  onRegenerate: () => void;
  onNewImage: () => void;
  processing: boolean;
}

export function Controls({
  numColors,
  detail,
  onNumColorsChange,
  onDetailChange,
  onRegenerate,
  onNewImage,
  processing,
}: ControlsProps) {
  return (
    <div className="controls">
      <label className="control-row">
        <span>Colors: {numColors}</span>
        <input
          type="range"
          min={4}
          max={36}
          value={numColors}
          onChange={(e) => onNumColorsChange(Number(e.target.value))}
        />
      </label>
      <label className="control-row">
        <span>Detail</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(detail * 100)}
          onChange={(e) => onDetailChange(Number(e.target.value) / 100)}
        />
      </label>
      <div className="control-buttons">
        <button onClick={onRegenerate} disabled={processing}>
          {processing ? "Working…" : "Regenerate"}
        </button>
        <button onClick={onNewImage} className="secondary">
          New image
        </button>
      </div>
    </div>
  );
}
