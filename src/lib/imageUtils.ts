export type MediaFolder = 'di_nfc/logos' | 'di_nfc/banners' | 'di_nfc/catalogue';

const ALLOWED_INPUT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const MAX_RAW_BYTES = 15 * 1024 * 1024; // 15 MB raw input cap before compression
const MAX_WEBP_BYTES = 2.8 * 1024 * 1024; // Stay under server 3 MB cap

export interface WebpConversionResult {
  blob: Blob;
  dataUrl: string;
  originalBytes: number;
  webpBytes: number;
  width: number;
  height: number;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Selected file could not be decoded as an image.'));
    img.src = src;
  });
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error('Browser failed to convert image to WebP.'));
        resolve(blob);
      },
      'image/webp',
      quality,
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to encode WebP image.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Always converts an uploaded JPEG/PNG/AVIF/WebP image into an optimized WebP image
 * in the browser before uploading to Cloudinary or PostgreSQL media storage.
 */
export async function convertFileToWebp(
  file: File,
  maxDimension = 1600,
  initialQuality = 0.82,
): Promise<WebpConversionResult> {
  if (!ALLOWED_INPUT_TYPES.has(file.type)) {
    throw new Error('Please upload a JPG, PNG, WebP, or AVIF image.');
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('Image must be smaller than 15 MB before conversion.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const targetWidth = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
  const targetHeight = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize image processor.');
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let quality = initialQuality;
  let blob = await canvasToWebpBlob(canvas, quality);

  // Adaptive quality step-down if output is still too heavy
  while (blob.size > MAX_WEBP_BYTES && quality > 0.45) {
    quality = Math.max(0.42, quality - 0.12);
    blob = await canvasToWebpBlob(canvas, quality);
  }
  if (blob.type !== 'image/webp') {
    throw new Error('WebP encoding is not supported by this browser.');
  }
  if (blob.size > MAX_WEBP_BYTES) {
    throw new Error('Compressed WebP image is still too large. Please pick a smaller image.');
  }

  const dataUrl = await blobToDataUrl(blob);
  return {
    blob,
    dataUrl,
    originalBytes: file.size,
    webpBytes: blob.size,
    width: targetWidth,
    height: targetHeight,
  };
}

/**
 * Uploads an already-converted WebP image:
 * 1) Tries signed direct Cloudinary upload if configured on the server.
 * 2) Falls back to authenticated PostgreSQL WebP storage (/api/v1/media/upload).
 */
export async function uploadWebpImage(
  file: File,
  folder: MediaFolder,
  maxDimension = 1600,
): Promise<{ url: string; originalBytes: number; webpBytes: number; storage: 'cloudinary' | 'server' }> {
  const converted = await convertFileToWebp(file, maxDimension);

  // Attempt server-signed Cloudinary upload first
  const signRes = await fetch('/api/v1/media/sign', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'DI-NFC',
    },
    body: JSON.stringify({ folder }),
  });

  if (signRes.ok) {
    const signPayload = await signRes.json();
    const s = signPayload?.data;
    if (s?.cloudName && s?.apiKey && s?.signature && s?.timestamp) {
      const form = new FormData();
      form.append('file', converted.blob, `upload-${Date.now()}.webp`);
      form.append('api_key', String(s.apiKey));
      form.append('timestamp', String(s.timestamp));
      form.append('folder', String(s.folder));
      form.append('signature', String(s.signature));

      const cldRes = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(s.cloudName)}/image/upload`, {
        method: 'POST',
        body: form,
      });
      if (!cldRes.ok) {
        throw new Error('Cloudinary upload failed. Check your Cloudinary account limits.');
      }
      const cldData = await cldRes.json();
      if (!cldData?.secure_url) {
        throw new Error('Cloudinary did not return an image URL.');
      }
      return {
        url: String(cldData.secure_url),
        originalBytes: converted.originalBytes,
        webpBytes: converted.webpBytes,
        storage: 'cloudinary',
      };
    }
  }

  // Fallback to authenticated server PostgreSQL WebP media storage
  const uploadRes = await fetch('/api/v1/media/upload', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'DI-NFC',
    },
    body: JSON.stringify({ folder, dataUrl: converted.dataUrl }),
  });

  const payload = await uploadRes.json().catch(() => null);
  if (!uploadRes.ok) {
    throw new Error(payload?.error?.message || 'Failed to upload WebP image.');
  }
  const url = payload?.data?.url;
  if (!url) throw new Error('Server did not return an uploaded image URL.');

  return {
    url: String(url),
    originalBytes: converted.originalBytes,
    webpBytes: converted.webpBytes,
    storage: 'server',
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
