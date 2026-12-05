import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useStore } from '../context/StoreContext';

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { setUser, showToast } = useStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const body = mode === 'login' ? { email, password } : { name, email, password };
      const res = await apiFetch<{ token: string; user: any }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body)
      });
      localStorage.setItem('monolith_token', res.token);
      setUser(res.user);
      showToast(`Welcome, ${res.user.name}`, 'success');
      navigate(res.user.role === 'admin' ? '/admin' : '/account');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-[#121216] border border-zinc-800 rounded-2xl p-8 space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white">{mode === 'login' ? 'Sign In' : 'Create Account'}</h1>
          <p className="text-xs text-zinc-400 mt-1">Access your MONOLITH orders, wishlist, and saved addresses.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white"
            />
          )}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3.5 py-2.5 text-sm text-white"
          />
          <button
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm transition-colors"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="text-center text-xs text-zinc-400">
          {mode === 'login' ? (
            <>Don't have an account? <button onClick={() => setMode('register')} className="text-amber-400 hover:underline">Register</button></>
          ) : (
            <>Already have an account? <button onClick={() => setMode('login')} className="text-amber-400 hover:underline">Sign In</button></>
          )}
        </div>

        <div className="border-t border-zinc-800 pt-4 space-y-2 text-xs">
          <div className="text-zinc-500 font-medium">Demo Credentials:</div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setMode('login'); setEmail('marcus@example.com'); setPassword('Customer@2026!'); }}
              className="flex-1 py-1.5 px-2 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-zinc-700"
            >
              Customer Demo
            </button>
            <button
              type="button"
              onClick={() => { setMode('login'); setEmail('admin@monolithgoods.com'); setPassword('Admin@2026!'); }}
              className="flex-1 py-1.5 px-2 rounded bg-zinc-900 border border-zinc-800 text-amber-400 hover:border-amber-500/50"
            >
              Admin Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
