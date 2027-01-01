import { useEffect, useState } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';
import { formatCountdown, cn } from '@/lib/utils.ts';

interface CountdownBadgeProps {
  expiresAt?: string | null;
  className?: string;
  compact?: boolean;
}

export function CountdownBadge({ expiresAt, className, compact = false }: CountdownBadgeProps) {
  const [tick, setTick] = useState(() => formatCountdown(expiresAt));

  useEffect(() => {
    setTick(formatCountdown(expiresAt));
    if (!expiresAt) return;
    const id = window.setInterval(() => {
      setTick(formatCountdown(expiresAt));
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  if (!expiresAt) return null;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums border whitespace-nowrap',
        tick.expired
          ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
          : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
        className,
      )}
    >
      {tick.expired ? (
        <>
          <AlertTriangle className="h-3 w-3 shrink-0" />
          {compact ? 'Expired' : 'Test Expired — Publish Needed'}
        </>
      ) : (
        <>
          <Clock className="h-3 w-3 shrink-0" />
          {compact ? `${tick.label}` : `Test Mode · ${tick.label} left`}
        </>
      )}
    </span>
  );
}
