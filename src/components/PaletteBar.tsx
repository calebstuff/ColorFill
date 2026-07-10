interface PaletteEntry {
  number: number;
  suggested: [number, number, number];
  filled: [number, number, number] | null;
}

interface PaletteBarProps {
  entries: PaletteEntry[];
  selectedNumber: number | null;
  selectedColor: string;
  showHints: boolean;
  onSelectNumber: (n: number) => void;
  onColorChange: (hex: string) => void;
  onUseSuggested: (n: number) => void;
  onToggleHints: () => void;
  onRevealAll: () => void;
  onReset: () => void;
  onDownload: () => void;
}

function toHex([r, g, b]: [number, number, number]): string {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function PaletteBar({
  entries,
  selectedNumber,
  selectedColor,
  showHints,
  onSelectNumber,
  onColorChange,
  onUseSuggested,
  onToggleHints,
  onRevealAll,
  onReset,
  onDownload,
}: PaletteBarProps) {
  return (
    <div className="palette-bar">
      <div className="palette-toolbar">
        <label className="color-picker-label">
          Paint color
          <input
            type="color"
            value={selectedColor}
            onChange={(e) => onColorChange(e.target.value)}
          />
        </label>
        <button className="secondary" onClick={onToggleHints}>
          {showHints ? "Hide hint colors" : "Show hint colors"}
        </button>
        <button className="secondary" onClick={onRevealAll}>
          Auto-fill all
        </button>
        <button className="secondary" onClick={onReset}>
          Clear fills
        </button>
        <button onClick={onDownload}>Download PNG</button>
      </div>
      <div className="palette-grid">
        {entries.map((entry) => (
          <button
            key={entry.number}
            className={`palette-swatch ${selectedNumber === entry.number ? "active" : ""}`}
            onClick={() => onSelectNumber(entry.number)}
            onDoubleClick={() => onUseSuggested(entry.number)}
            title="Click to select, double-click to auto-fill with the suggested color"
          >
            <span className="palette-number">{entry.number}</span>
            <span
              className="palette-color"
              style={{
                background: entry.filled ? toHex(entry.filled) : "#fff",
                borderColor: showHints ? toHex(entry.suggested) : "#999",
              }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
