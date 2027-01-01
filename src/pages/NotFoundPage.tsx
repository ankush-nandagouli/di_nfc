import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button.tsx';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1117] flex items-center justify-center p-6">
      <div className="max-w-sm text-center space-y-4">
        <p className="font-mono text-sm font-semibold text-amber-600 dark:text-amber-400">404</p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Page not found</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          The requested page or digital business profile does not exist.
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <Button asChild variant="outline">
            <Link to="/">Home</Link>
          </Button>
          <Button asChild>
            <Link to="/dashboard">Dashboard</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
