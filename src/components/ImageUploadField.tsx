import { useRef, useState } from 'react';
import { Upload, X, CheckCircle2, Loader2, Link2 } from 'lucide-react';
import { formatBytes, uploadWebpImage, type MediaFolder } from '@/lib/imageUtils.ts';
import { isSafeHttpUrl } from '@/lib/utils.ts';
import { Input } from '@/components/ui/primitives.tsx';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: MediaFolder;
  maxDimension?: number;
  helperText?: string;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  folder,
  maxDimension = 1600,
  helperText,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<string | null>(null);
  const [showUrlBox, setShowUrlBox] = useState(false);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setError(null);
    setStats(null);
    setUploading(true);
    try {
      const res = await uploadWebpImage(file, folder, maxDimension);
      onChange(res.url);
      setStats(`${formatBytes(res.originalBytes)} → ${formatBytes(res.webpBytes)} WebP`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</label>
        <button
          type="button"
          onClick={() => setShowUrlBox((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          <Link2 className="h-3 w-3" />
          {showUrlBox ? 'Hide URL' : 'Paste URL'}
        </button>
      </div>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className="flex items-center gap-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 p-2.5"
      >
        {isSafeHttpUrl(value) ? (
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
            <img src={value} alt={label} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => {
                onChange('');
                setStats(null);
              }}
              aria-label="Remove image"
              className="absolute -right-0.5 -top-0.5 rounded-bl-md bg-slate-900/80 p-0.5 text-white hover:bg-red-600"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400">
            <Upload className="h-4 w-4" />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-1">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
          >
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Converting to WebP…
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" />
                Upload Photo (auto WebP)
              </>
            )}
          </button>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {stats ? (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="h-3 w-3" />
                {stats}
              </span>
            ) : (
              helperText || 'JPG/PNG/WebP/AVIF · converted to WebP before upload'
            )}
          </p>
        </div>
      </div>

      {showUrlBox && (
        <Input
          placeholder="https://... or /api/v1/media/img_..."
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setStats(null);
          }}
        />
      )}

      {error && <p className="text-[11px] font-medium text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
