import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/stores/authContext.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Card, Input, Label } from '@/components/ui/primitives.tsx';
import { DAKSHYAM_LOGO_URL } from '../../packages/shared/constants/index.ts';

export function LoginPage() {
  const { user, authReady, needsSetup, login, register, setupAdmin } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (authReady && user) {
      navigate('/dashboard', { replace: true });
    }
  }, [authReady, user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      if (needsSetup) {
        await setupAdmin({ name, email, phone, password });
        toast.success('Super Admin account created and signed in.');
      } else if (mode === 'register') {
        await register({ name, email, phone, password });
        toast.success('Account created successfully.');
      } else {
        await login(email, password);
        toast.success('Signed in successfully.');
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1117] flex flex-col items-center justify-center p-5">
      <Card className="w-full max-w-md p-8 space-y-6">
        <div className="space-y-2 text-center">
          <Link to="/" className="inline-flex flex-col items-center gap-2 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            <img src={DAKSHYAM_LOGO_URL} alt="Dakshyam Innovations" className="h-14 w-auto max-w-[160px] object-contain" />
            <span>DI NFC</span>
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {needsSetup
              ? 'Initial Super Admin Setup'
              : mode === 'register'
                ? 'Create business account'
                : 'Sign in to your workspace'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {needsSetup
              ? 'Create the first Super Admin account for your Supabase PostgreSQL database. This setup locks permanently once claimed.'
              : 'Manage your businesses, physical NFC card inventory, QR standees, and tap analytics.'}
          </p>
        </div>

        {!needsSetup && (
          <div className="grid grid-cols-2 rounded-lg border border-slate-200 p-1 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Register
            </button>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {(needsSetup || mode === 'register') && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="auth-name">Full name</Label>
                <Input
                  id="auth-name"
                  required
                  minLength={2}
                  placeholder="Ankush Nandagouli"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="auth-phone">Phone (optional)</Label>
                <Input
                  id="auth-phone"
                  placeholder="+91 9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="auth-email">Email address</Label>
            <Input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="auth-password">Password</Label>
            <Input
              id="auth-password"
              type="password"
              required
              minLength={needsSetup || mode === 'register' ? 8 : 1}
              autoComplete={needsSetup || mode === 'register' ? 'new-password' : 'current-password'}
              placeholder={needsSetup || mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <Button type="submit" className="w-full h-11" disabled={loading}>
            {loading
              ? 'Please wait...'
              : needsSetup
                ? 'Create Super Admin'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Sign In'}
          </Button>
        </form>

        <div className="pt-2 text-center">
          <Link to="/" className="text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
            ← Back to DI NFC home
          </Link>
        </div>
      </Card>
    </div>
  );
}
