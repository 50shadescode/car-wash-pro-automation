import { Link } from 'react-router-dom';
import { ArrowRight, CarFront, Clock3, ShieldCheck, Sparkles } from 'lucide-react';

export default function LandingPage() {
  return <main className="overflow-hidden">
    <section className="bg-slate-950 px-5 py-20 text-white md:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
        <div><span className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-400/10 px-4 py-2 text-xs font-bold uppercase tracking-widest text-blue-300"><Sparkles size={14}/> Smarter vehicle care</span><h1 className="mt-6 text-5xl font-black leading-tight md:text-6xl">A cleaner car.<br/><span className="text-blue-400">A smoother day.</span></h1><p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">Book your wash in minutes. Our team manages every vehicle through a clear, trackable service queue.</p><div className="mt-9 flex flex-wrap gap-3"><Link to="/customer" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-4 font-black hover:bg-blue-500">Book your wash <ArrowRight size={18}/></Link><Link to="/login" className="rounded-xl border border-slate-700 px-6 py-4 font-bold hover:bg-slate-800">Staff portal</Link></div></div>
        <div className="rounded-[2rem] border border-white/10 bg-gradient-to-br from-blue-500/20 to-cyan-400/5 p-8"><div className="rounded-3xl border border-white/10 bg-slate-900/80 p-8"><CarFront className="h-16 w-16 text-blue-400"/><p className="mt-8 text-sm font-bold uppercase tracking-widest text-slate-400">CarWash Pro workflow</p><div className="mt-5 space-y-3">{['Book a service','Vehicle arrival check-in','Wash in progress','Completion & handover'].map((item,i)=><div key={item} className="flex items-center gap-3 rounded-xl bg-white/5 p-4"><span className="grid h-8 w-8 place-items-center rounded-full bg-blue-500/20 text-sm font-black text-blue-300">{i+1}</span><span className="font-semibold">{item}</span></div>)}</div></div></div>
      </div>
    </section>
    <section className="mx-auto grid max-w-6xl gap-5 px-5 py-16 md:grid-cols-3">{[{icon:<Clock3/>,title:'Simple booking',desc:'Choose a vehicle, service and convenient time slot.'},{icon:<ShieldCheck/>,title:'Managed securely',desc:'Staff access is protected by authenticated roles.'},{icon:<CarFront/>,title:'Visible progress',desc:'The team tracks each vehicle from arrival to completion.'}].map(item=><article key={item.title} className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm"><div className="text-blue-600">{item.icon}</div><h2 className="mt-4 text-xl font-black text-slate-900">{item.title}</h2><p className="mt-2 leading-7 text-slate-600">{item.desc}</p></article>)}</section>
    <footer className="border-t border-slate-200 px-5 py-8 text-center text-sm text-slate-500">© {new Date().getFullYear()} CarWash Pro. Vehicle care, made easier.</footer>
  </main>;
}
