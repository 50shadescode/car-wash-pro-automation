import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Building2, Droplets, Loader2, ShieldCheck } from 'lucide-react';
import api from './api';

export default function SignupPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name:'', ownerName:'', email:'', phone:'', password:'', packageCode:'standard' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const update = e => setForm(current => ({ ...current, [e.target.name]: e.target.value }));
  const submit = async e => {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const { data } = await api.post('/auth/workspaces', form);
      setNotice(data.msg || 'Registration received. Your subscription awaits activation.');
      return;
      localStorage.setItem('token', data.token);
      localStorage.setItem('refreshToken', data.refreshToken);
      localStorage.setItem('role', data.user.role);
      localStorage.setItem('userName', data.user.name);
      localStorage.setItem('userEmail', data.user.email);
      localStorage.setItem('tenantId', data.user.tenantId);
      localStorage.setItem('tenantSlug', data.tenant.slug);
      window.dispatchEvent(new Event('auth-change'));
      
    } catch (err) {
      setError(err.response?.data?.msg || 'Workspace setup failed. Please try again.');
    } finally { setLoading(false); }
  };
  return <main className="relative flex min-h-[calc(100vh-64px)] items-center justify-center overflow-hidden bg-[#071827] px-4 py-12 text-white">
    <div className="absolute -right-40 -top-40 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl"/>
    <div className="relative grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-white/10 bg-[#0c2032] shadow-2xl lg:grid-cols-[.85fr_1.15fr]">
      <aside className="hidden flex-col justify-between bg-gradient-to-br from-cyan-400 to-blue-600 p-10 text-slate-950 lg:flex">
        <div><div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-950 text-cyan-300"><Droplets size={26}/></span><span className="text-2xl font-black">AquaDrive</span></div><p className="mt-16 text-xs font-black uppercase tracking-[.2em]">Your operation. Your workspace.</p><h1 className="mt-4 text-4xl font-black leading-tight">Bring every branch and every bay into view.</h1><p className="mt-5 leading-7 text-slate-900/75">Start with your main wash location. Add your team and additional branches as your operation grows.</p></div>
        <div className="flex items-center gap-3 text-sm font-bold"><ShieldCheck size={20}/> Business data stays in your workspace.</div>
      </aside>
      <section className="p-7 sm:p-10">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm font-bold text-slate-400 transition hover:text-cyan-300"><ArrowLeft size={16}/> Back to AquaDrive</Link>
        <div className="mb-8"><div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-cyan-400/10 text-cyan-300"><Building2 size={24}/></div><h2 className="text-3xl font-black">Create your workspace</h2><p className="mt-2 text-sm leading-6 text-slate-400">Set up your car wash business and owner account. Your main branch is created automatically.</p></div>
        {error && <p role="alert" className="mb-5 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
        {notice ? <div className="rounded-2xl border border-cyan-300/20 bg-cyan-300/10 p-5 text-sm leading-7 text-cyan-100"><strong className="block text-lg">Your car wash is registered</strong>{notice}<p className="mt-3">After subscription activation, sign in to access your workspace.</p><Link to="/login" className="mt-4 inline-block font-bold underline">Go to sign in</Link></div> : <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-semibold text-slate-300">Business / car wash name<input required name="name" value={form.name} onChange={update} placeholder="e.g. Aqua Shine Car Care" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/50 p-4 text-white outline-none transition focus:border-cyan-400"/></label>
          <label className="block text-sm font-semibold text-slate-300">Owner full name<input required name="ownerName" value={form.ownerName} onChange={update} placeholder="Your full name" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/50 p-4 text-white outline-none focus:border-cyan-400"/></label>
          <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-slate-300">Work email<input required type="email" name="email" value={form.email} onChange={update} placeholder="you@business.com" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/50 p-4 text-white outline-none focus:border-cyan-400"/></label><label className="block text-sm font-semibold text-slate-300">Phone number<input name="phone" value={form.phone} onChange={update} placeholder="+254..." className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/50 p-4 text-white outline-none focus:border-cyan-400"/></label></div>
          <fieldset className="space-y-3"><legend className="text-sm font-semibold text-slate-300">Select a monthly package</legend><label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 p-4"><input type="radio" name="packageCode" checked={form.packageCode==='standard'} onChange={()=>setForm(v=>({...v,packageCode:'standard'}))}/><span><strong>Standard · KSh 1,500/month</strong><small className="mt-1 block text-slate-400">Bookings, check-in, wash-bay queue, staff and reports.</small></span></label><label className="flex cursor-pointer items-start gap-3 rounded-xl border border-cyan-400/50 bg-cyan-400/5 p-4"><input type="radio" name="packageCode" checked={form.packageCode==='professional'} onChange={()=>setForm(v=>({...v,packageCode:'professional'}))}/><span><strong>Professional · KSh 2,500/month</strong><small className="mt-1 block text-cyan-100">Everything in Standard plus CCTV capture.</small></span></label></fieldset><label className="block text-sm font-semibold text-slate-300">Password <span className="font-normal text-slate-500">(at least 10 characters)</span><input required minLength={10} type="password" name="password" value={form.password} onChange={update} autoComplete="new-password" placeholder="Create a strong password" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/50 p-4 text-white outline-none focus:border-cyan-400"/></label>
          <button disabled={loading} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 p-4 font-black text-slate-950 transition hover:-translate-y-0.5 hover:bg-cyan-300 disabled:opacity-60">{loading ? <Loader2 className="animate-spin"/> : <>Create workspace <ArrowRight size={18}/></>}</button>
        </form>}
        <p className="mt-6 text-center text-sm text-slate-400">Already have a workspace? <Link to="/login" className="font-bold text-cyan-300 hover:text-cyan-200">Sign in</Link></p>
      </section>
    </div>
  </main>;
}
