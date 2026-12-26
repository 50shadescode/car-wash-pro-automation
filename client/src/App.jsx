import { BrowserRouter as Router, Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Camera, LayoutDashboard, Lock, LogOut, ShieldCheck } from 'lucide-react';
import LandingPage from './pages/LandingPage';
import CustomerPortal from './pages/CustomerPortal';
import StaffDashboard from './pages/StaffDashboard';
import AdminDashboard from './pages/AdminDashboard';
import CctvPlanGate from './pages/CctvPlanGate';
import LoginPage from './LoginPage';
import SignupPage from './SignupPage';
import PlatformDashboard from './pages/PlatformDashboard';
import CarWashDiscovery from './pages/CarWashDiscovery';

function AquaDriveBrand() {
  return <Link to="/" className="flex items-center gap-2.5" aria-label="AquaDrive home">
    <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-cyan-300 to-blue-500 text-slate-950"><svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true"><path d="M16 3C12 10 6 15 6 21a10 10 0 0 0 20 0c0-6-6-11-10-18Z" stroke="currentColor" strokeWidth="2.2"/><path d="M9 20c3-1 5-1 7 0s4 1 7 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></span>
    <span className="text-xl font-black tracking-tight text-slate-950">Aqua<span className="text-cyan-600">Drive</span></span>
  </Link>;
}
function AppShell() {
  const [userRole, setUserRole] = useState(localStorage.getItem('role') || 'none');
  const navigate = useNavigate();
  useEffect(() => {
    const syncAuth = () => setUserRole(localStorage.getItem('role') || 'none');
    window.addEventListener('storage', syncAuth); window.addEventListener('auth-change', syncAuth);
    return () => { window.removeEventListener('storage', syncAuth); window.removeEventListener('auth-change', syncAuth); };
  }, []);
  const logout = () => {
    ['token', 'refreshToken', 'role', 'userName', 'userEmail', 'tenantId', 'tenantSlug'].forEach(key => localStorage.removeItem(key));
    setUserRole('none'); window.dispatchEvent(new Event('auth-change')); navigate('/login', { replace: true });
  };
  return <div className="min-h-screen bg-slate-50 font-sans">
    <nav className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 px-4 py-3 shadow-sm backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between"><AquaDriveBrand/>
        <div className="flex items-center gap-3">
          {userRole === 'none' ? <><Link to="/discover" className="text-sm font-bold text-cyan-700 hover:text-cyan-900">Find a car wash</Link><Link to="/signup" className="text-sm font-bold text-slate-600 hover:text-cyan-700">For car washes</Link><Link to="/login" className="flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-cyan-700"><Lock size={15}/> Team login</Link></> : <>
            <Link to="/staff" className="hidden items-center gap-2 text-sm font-bold text-slate-600 md:flex"><LayoutDashboard size={16}/> Workstation</Link>
            <Link to="/simulator" className="hidden items-center gap-2 text-sm font-bold text-slate-600 md:flex"><Camera size={16}/> Check-in</Link>
            {userRole === 'platform_admin' && <Link to="/platform" className="hidden items-center gap-2 text-sm font-bold text-cyan-700 md:flex"><ShieldCheck size={16}/> Platform</Link>}
            {['admin','owner'].includes(userRole) && <Link to="/admin" className="hidden items-center gap-2 text-sm font-bold text-cyan-700 md:flex"><ShieldCheck size={16}/> Management</Link>}
            <button onClick={logout} className="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-red-50 hover:text-red-600"><LogOut size={16}/><span className="hidden sm:inline">Sign out</span></button>
          </>}
        </div>
      </div>
    </nav>
    <Routes>
      <Route path="/" element={<LandingPage/>}/>
      <Route path="/discover" element={<CarWashDiscovery/>}/>
      <Route path="/login" element={userRole === 'none' ? <LoginPage onLoginSuccess={role => setUserRole(role)}/> : <Navigate to={userRole === 'platform_admin' ? '/platform' : ['admin','owner'].includes(userRole) ? '/admin' : '/staff'} replace/>}/>
      <Route path="/customer" element={<CustomerPortal/>}/>
      <Route path="/signup" element={<SignupPage/>}/>
      <Route path="/platform" element={userRole === "platform_admin" ? <PlatformDashboard/> : <Navigate to="/login" replace/>}/>
      <Route path="/staff" element={['staff','admin','owner'].includes(userRole) ? <StaffDashboard/> : <Navigate to="/login" replace/>}/>
      <Route path="/simulator" element={['staff','admin','owner'].includes(userRole) ? <CctvPlanGate/> : <Navigate to="/login" replace/>}/>
      <Route path="/admin" element={['admin','owner'].includes(userRole) ? <AdminDashboard/> : <Navigate to="/login" replace/>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  </div>;
}
export default function App() { return <Router><AppShell/></Router>; }
