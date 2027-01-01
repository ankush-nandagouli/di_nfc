import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button.tsx';
import { cn } from '@/lib/utils.ts';

export function QRCodePanel({
  value,
  filename = 'di-nfc-qr',
  size = 220,
  className,
}: {
  value: string;
  filename?: string;
  size?: number;
  className?: string;
}) {
  const [svgMarkup, setSvgMarkup] = useState('');
  const [pngUrl, setPngUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!value) return;
    Promise.all([
      QRCode.toString(value, {
        type: 'svg',
        width: size,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: '#0F172A', light: '#FFFFFF' },
      }),
      QRCode.toDataURL(value, {
        width: Math.max(512, size * 2),
        margin: 2,
        errorCorrectionLevel: 'H',
        color: { dark: '#0F172A', light: '#FFFFFF' },
      }),
    ])
      .then(([svg, png]) => {
        if (!active) return;
        setSvgMarkup(svg);
        setPngUrl(png);
      })
      .catch((err) => console.error('QR generation failed:', err));
    return () => {
      active = false;
    };
  }, [value, size]);

  const downloadPng = () => {
    if (!pngUrl) return;
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `${filename}.png`;
    a.click();
  };

  const downloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={cn('flex flex-col items-center gap-3', className)}>
      <div className="rounded-xl border border-slate-200 bg-white p-3">
        {pngUrl ? (
          <img
            src={pngUrl}
            alt={`QR code for ${filename}`}
            width={size}
            height={size}
            className="block rounded-md"
          />
        ) : (
          <div style={{ width: size, height: size }} className="animate-pulse rounded-md bg-slate-100" />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button size="sm" variant="outline" onClick={downloadPng} disabled={!pngUrl}>
          <Download className="h-3.5 w-3.5" />
          Download PNG
        </Button>
        <Button size="sm" variant="outline" onClick={downloadSvg} disabled={!svgMarkup}>
          <Download className="h-3.5 w-3.5" />
          Download SVG
        </Button>
      </div>
    </div>
  );
}
