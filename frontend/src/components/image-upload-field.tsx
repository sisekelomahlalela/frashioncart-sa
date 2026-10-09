import { useState, useRef, useId, type ChangeEvent, type DragEvent } from "react";
import { Upload, X, RefreshCw, Image as ImageIcon, AlertCircle } from "lucide-react";

export type ImageUploadFieldProps = {
  label: string;
  value?: string;
  onChange: (value: string) => void;
  aspectRatioLabel?: string;
  recommendation?: string;
  maxSizeMb?: number;
  previewHeightClass?: string;
  ariaLabel?: string;
};

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const DEFAULT_MAX_SIZE_MB = 5;

export function ImageUploadField({
  label,
  value,
  onChange,
  aspectRatioLabel = "Recommended: Landscape 3:1",
  recommendation = "Supported formats: JPEG, PNG, WebP · Max 5MB",
  maxSizeMb = DEFAULT_MAX_SIZE_MB,
  previewHeightClass = "h-36",
  ariaLabel,
}: ImageUploadFieldProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateAndProcessFile = (file: File) => {
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Please select a valid image file (JPEG, PNG, or WebP). SVGs and other formats are not supported.");
      return;
    }

    const maxBytes = maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(`Image file size must be under ${maxSizeMb}MB. Selected file is ${(file.size / (1024 * 1024)).toFixed(1)}MB.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result;
      if (typeof result === "string") {
        onChange(result);
      }
    };
    reader.onerror = () => {
      setError("Failed to read image file. Please try selecting again.");
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
    // reset input value so re-uploading the same file still triggers onChange
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      validateAndProcessFile(file);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
    setError(null);
  };

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <label htmlFor={inputId} className="eyebrow text-foreground">
          {label}
        </label>
        <span className="text-[11px] text-muted-foreground">{aspectRatioLabel}</span>
      </div>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={handleFileChange}
        aria-label={ariaLabel || label}
      />

      {value ? (
        <div className="relative group border border-border bg-card overflow-hidden">
          <div className={`w-full ${previewHeightClass} flex items-center justify-center bg-secondary/30 relative`}>
            <img
              src={value}
              alt={`${label} preview`}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-background/60 backdrop-blur-xs opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleTriggerUpload}
                className="inline-flex items-center gap-1.5 bg-foreground text-background px-3 py-1.5 text-xs font-medium uppercase tracking-wider hover:opacity-90 transition-opacity"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Replace
              </button>
              <button
                type="button"
                onClick={handleRemove}
                className="inline-flex items-center gap-1.5 bg-destructive text-destructive-foreground px-3 py-1.5 text-xs font-medium uppercase tracking-wider hover:opacity-90 transition-opacity"
              >
                <X className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
          </div>
          <div className="p-2.5 flex items-center justify-between text-xs text-muted-foreground border-t border-border bg-card">
            <span className="flex items-center gap-1.5 truncate">
              <ImageIcon className="h-3.5 w-3.5 text-primary shrink-0" />
              Image loaded & ready
            </span>
            <button
              type="button"
              onClick={handleTriggerUpload}
              className="text-xs uppercase tracking-wider underline underline-offset-4 hover:text-foreground font-medium"
            >
              Change
            </button>
          </div>
        </div>
      ) : (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={handleTriggerUpload}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleTriggerUpload();
            }
          }}
          className={`border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
            dragOver
              ? "border-primary bg-primary/5"
              : "border-border hover:border-muted-foreground bg-card/50 hover:bg-card"
          }`}
        >
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-secondary/80 text-muted-foreground mb-3">
            <Upload className="h-5 w-5 text-foreground" />
          </div>
          <p className="text-sm font-medium text-foreground">
            Click to upload or drag & drop
          </p>
          <p className="text-xs text-muted-foreground mt-1">{recommendation}</p>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-1.5 text-xs text-destructive mt-1.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
