import { useRef, type DragEvent } from "react";

interface UploaderProps {
  onFile: (file: File) => void;
}

export function Uploader({ onFile }: UploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  return (
    <div
      className="uploader"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
      <div className="uploader-icon">🖼️</div>
      <p>
        <strong>Tap to upload a photo</strong>
        <br />
        or drag one here
      </p>
      <p className="uploader-hint">Works best with anime/cel-shaded art</p>
    </div>
  );
}
