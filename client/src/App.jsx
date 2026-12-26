import { BrowserRouter as Router, Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Camera, Droplets, LayoutDashboard, Lock, LogOut, ShieldCheck } from 'lucide-react';
import LandingPage from './pages/LandingPage';
import CustomerPortal from './pages/CustomerPortal';
import StaffDashboard from './pages/StaffDashboard';
import AdminDashboard from './pages/AdminDashboard';
import CCTVSimulator from './pages/CCTVSimulator';
import LoginPage from './LoginPage';

function AppShell() {
  const [userRole, setUserRole] = useState(localStorage.getItem('role') || 'none');
  const navigate = useNavigate();

  useEffect(() => {
    const syncAuth = () => setUserRole(localStorage.getItem('role') || 'none');
    window.addEventListener('storage', syncAuth);
    window.addEventListener('auth-change', syncAuth);
    return () => {
      window.removeEventListener('storage', syncAuth);
      window.removeEventListener('auth-change', syncAuth);
    };
  }, []);

  const logout = () => {
    ['token', 'refreshToken', 'role', 'userName', 'userEmail'].forEach(key => localStorage.removeItem(key));
    setUserRole('none');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      <nav className="sticky top-0 z-50 border-b border-slate-200 bg-white px-4 py-4 shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2 text-xl font-black tracking-tight text-blue-600">
            <Droplets className="h-8 w-8" /> CARWASH<span className="font-light text-slate-800">PRO</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/customer" className="text-sm font-bold text-slate-600 hover:text-blue-600">Book a wash</Link>
            {userRole === 'none' ? (
              <Link to="/login" className="flex items-center gap-2 rounded-xl bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700"><Lock size={15}/> Staff login</Link>
            ) : (
              <>
                <Link to="/staff" className="hidden items-center gap-2 text-sm font-bold text-slate-600 md:flex"><LayoutDashboard size={16}/> Workstation</Link>
                <Link to="/simulator" className="hidden items-center gap-2 text-sm font-bold text-slate-600 md:flex"><Camera size={16}/> CCTV</Link>
                {userRole === 'admin' && <Link to="/admin" className="hidden items-center gap-2 text-sm font-bold text-red-600 md:flex"><ShieldCheck size={16}/> Admin</Link>}
                <button onClick={logout} className="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 hover:bg-red-50 hover:text-red-600"><LogOut size={16}/><span className="hidden sm:inline">Logout</span></button>
              </>
            )}
          </div>
        </div>
      </nav>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={userRole === 'none' ? <LoginPage onLoginSuccess={role => setUserRole(role)} /> : <Navigate to={userRole === 'admin' ? '/admin' : '/staff'} replace />} />
        <Route path="/customer" element={<CustomerPortal />} />
        <Route path="/staff" element={userRole === 'staff' || userRole === 'admin' ? <StaffDashboard /> : <Navigate to="/login" replace />} />
        <Route path="/simulator" element={userRole === 'staff' || userRole === 'admin' ? <CCTVSimulator /> : <Navigate to="/login" replace />} />
        <Route path="/admin" element={userRole === 'admin' ? <AdminDashboard /> : <Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return <Router><AppShell /></Router>;
}
