import { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall.ts';
import { Button } from '@/components/ui/button.tsx';
import { Dialog, DialogContent } from '@/components/ui/dialog.tsx';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => void install()}
        className="whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" />
        {compact ? 'Install' : 'Install App'}
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowIOSGuide(true)}
          className="whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Install on iOS
        </Button>
        <Dialog open={showIOSGuide} onOpenChange={setShowIOSGuide}>
          <DialogContent
            title="Install DI NFC on iPhone or iPad"
            description="Add DI NFC to your home screen for instant standalone access."
          >
            <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-decimal pl-5">
              <li>Tap the Share icon in the Safari toolbar.</li>
              <li>Scroll down and select Add to Home Screen.</li>
              <li>Tap Add to launch DI NFC in standalone mode.</li>
            </ol>
            <div className="mt-5 flex justify-end">
              <Button variant="secondary" onClick={() => setShowIOSGuide(false)}>
                Close
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return null;
}
