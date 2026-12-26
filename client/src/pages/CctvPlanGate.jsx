import {useEffect,useState} from 'react';
import {Camera} from 'lucide-react';
import api from '../api';
import CCTVSimulator from './CCTVSimulator';
export default function CctvPlanGate(){
 const [state,setState]=useState({loading:true,enabled:false,error:''});
 useEffect(()=>{let alive=true;api.get('/auth/me').then(r=>{if(alive)setState({loading:false,enabled:!!r.data.entitlements?.cctvCaptureEnabled,error:''});}).catch(e=>{if(alive)setState({loading:false,enabled:false,error:e.response?.data?.msg||'Unable to verify subscription.'});});return()=>{alive=false;};},[]);
 if(state.loading)return <div className="grid min-h-[60vh] place-items-center"><span className="animate-pulse font-bold text-cyan-700">Checking Professional package entitlement…</span></div>;
 if(!state.enabled)return <main className="grid min-h-[65vh] place-items-center bg-slate-50 px-5"><section className="max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cyan-50 text-cyan-700"><Camera/></div><h1 className="mt-5 text-2xl font-black text-slate-950">CCTV capture is a Professional feature</h1><p className="mt-3 text-sm leading-7 text-slate-500">Upgrade this car wash to Professional at KSh 2,500 per month to enable CCTV capture entitlement. Standard costs KSh 1,500 per month.</p>{state.error&&<p className="mt-3 text-xs text-amber-700">{state.error}</p>}</section></main>;
 return <CCTVSimulator/>;
}
