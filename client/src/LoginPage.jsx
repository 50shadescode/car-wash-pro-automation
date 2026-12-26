import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LockKeyhole, Loader2 } from 'lucide-react';
import api from './api';

export default function LoginPage({ onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async event => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('token', data.token);
      localStorage.setItem('refreshToken', data.refreshToken);
      localStorage.setItem('role', data.user.role);
      localStorage.setItem('userName', data.user.name);
      localStorage.setItem('userEmail', data.user.email);
      if (data.user.tenantId) localStorage.setItem('tenantId', data.user.tenantId);
      if (data.tenant?.slug) localStorage.setItem('tenantSlug', data.tenant.slug);
      window.dispatchEvent(new Event('auth-change'));
      onLoginSuccess?.(data.user.role);
      if (data.user.tenantId) localStorage.setItem('tenantId', data.user.tenantId);
      navigate(data.user.role === 'platform_admin' ? '/platform' : ['admin','owner'].includes(data.user.role) ? '/admin' : '/staff', { replace: true });
    } catch (err) {
      setError(err.response?.data?.msg || 'Unable to sign in. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  return <main className="flex min-h-[85vh] items-center justify-center bg-slate-950 p-5 text-white">
    <form onSubmit={handleLogin} className="w-full max-w-md space-y-6 rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
      <div className="text-center"><div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-blue-600"><LockKeyhole/></div><h1 className="text-3xl font-black">Staff sign in</h1><p className="mt-2 text-sm text-slate-400">AquaDrive platform administrators and car-wash teams</p></div>
      {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      <label className="block text-sm font-semibold">Work email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-800 p-4 outline-none focus:border-blue-500" placeholder="name@carwash.com"/></label>
      <label className="block text-sm font-semibold">Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-800 p-4 outline-none focus:border-blue-500" placeholder="Your password"/></label>
      <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 p-4 font-black hover:bg-blue-500 disabled:opacity-60">{loading && <Loader2 className="animate-spin"/>}{loading ? 'Signing in…' : 'Sign in securely'}</button>
    </form>
  </main>;
}
