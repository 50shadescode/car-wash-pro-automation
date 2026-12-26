import React, { useState, useEffect } from 'react';
import api from '../api';
import { 
  TrendingUp, Users, DollarSign, Clock, Settings, 
  Download, Search, Eye, Trash2, Loader2, AlertCircle 
} from 'lucide-react';

const AdminDashboard = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewingDetails, setViewingDetails] = useState(null);
  const [branchLocation,setBranchLocation]=useState({address:'',city:'',latitude:'',longitude:''});
  const [locationNotice,setLocationNotice]=useState('');
  const [locationBusy,setLocationBusy]=useState(false);

  // 1. Fetch live data from Supabase
  const fetchAdminData = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await api.get('/bookings');
      setBookings(res.data);
      setLoading(false);
    } catch (err) {
      console.error("Error fetching admin data:", err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
    api.get('/discovery/my-branch').then(({data})=>{const b=data.branch||{};setBranchLocation({address:b.address||'',city:b.city||'',latitude:b.latitude??'',longitude:b.longitude??''});}).catch(()=>{});
  }, []);

  const saveBranchLocation=async(e)=>{e.preventDefault();setLocationBusy(true);setLocationNotice('');try{const {data}=await api.patch('/discovery/my-branch',branchLocation);setLocationNotice(data.msg);}catch(err){setLocationNotice(err.response?.data?.msg||'Unable to save branch location.');}finally{setLocationBusy(false);}};
  const useDeviceLocation=()=>{if(!navigator.geolocation){setLocationNotice('Location is not available in this browser.');return;}navigator.geolocation.getCurrentPosition(pos=>setBranchLocation(v=>({...v,latitude:pos.coords.latitude.toFixed(6),longitude:pos.coords.longitude.toFixed(6)})),()=>setLocationNotice('Allow location access or enter coordinates manually.'),{enableHighAccuracy:true,timeout:10000});};

  // 2. LIVE CALCULATIONS (Replacing static mock data)
  const totalRevenue = bookings
    .filter(b => b.status === 'completed' && b.paymentStatus === 'paid')
    .reduce((sum, b) => sum + (b.totalPrice || 0), 0);

  const activeWashes = bookings.filter(b => ['pending', 'arrived', 'in-progress'].includes(b.status)).length;
  
  const totalCustomers = new Set(bookings.map(b => b.email)).size;

  const stats = [
    { label: "Paid Revenue", value: `Ksh ${totalRevenue.toLocaleString()}`, change: "Verified payments", icon: <DollarSign className="text-blue-600" />, color: "bg-blue-50" },
    { label: "Active Washes", value: activeWashes.toString(), change: "In Queue", icon: <Clock className="text-emerald-600" />, color: "bg-emerald-50" },
    { label: "Unique Clients", value: totalCustomers.toString(), change: "+5%", icon: <Users className="text-purple-600" />, color: "bg-purple-50" },
    { label: "Satisfaction", value: "—", change: "Not tracked", icon: <TrendingUp className="text-amber-600" />, color: "bg-amber-50" },
  ];

  // 3. Admin Actions (Delete)
  const handleDelete = async (id) => {
    if (window.confirm("Delete this booking record permanently?")) {
      try {
        const token = localStorage.getItem('token');
        await api.delete(`/bookings/${id}`);
        setBookings(bookings.filter(b => b._id !== id));
      } catch (err) {
        alert("Failed to delete booking.");
      }
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
      <Loader2 className="w-12 h-12 text-blue-600 animate-spin mb-4" />
      <p className="text-slate-500 font-bold animate-pulse">Syncing Command Center...</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Admin Command Center</h1>
            <p className="text-slate-500 font-medium italic">Monitoring business performance live</p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => { const rows = [["Customer","Email","Phone","Plate","Vehicle","Service","Amount KES","Status","Date","Time"], ...bookings.map(b => [b.customerName,b.email,b.phone,b.licensePlate,b.vehicleType,b.service,b.totalPrice,b.status,b.date,b.time])]; const csv = rows.map(row => row.map(value => '"' + String(value ?? "").replace(/"/g, '""') + '"').join(",")).join("\n"); const blob = new Blob([csv], { type: "text/csv;charset=utf-8" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "carwash-bookings.csv"; link.click(); URL.revokeObjectURL(url); }} className="flex items-center gap-2 bg-white border border-slate-200 px-6 py-3 rounded-xl font-bold text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
              <Download className="w-4 h-4" /> Export CSV
            </button>
            <button className="bg-slate-900 text-white p-3 rounded-xl hover:bg-slate-800 transition-all shadow-lg">
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>

        <section className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-black text-slate-950">Customer discovery & branch map</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">Add your real branch address and map pin. Once your subscription is active and services are configured, customers can find your car wash in AquaDrive and book directly.</p></div><button type="button" onClick={useDeviceLocation} className="rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-2.5 text-xs font-black text-cyan-800">Use this device's location</button></div><form onSubmit={saveBranchLocation} className="mt-5 grid gap-3 md:grid-cols-2"><label className="text-xs font-bold text-slate-500">Street address<input required value={branchLocation.address} onChange={e=>setBranchLocation(v=>({...v,address:e.target.value}))} placeholder="e.g. Thika Road, near..." className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 outline-none focus:border-cyan-400"/></label><label className="text-xs font-bold text-slate-500">Town / neighbourhood<input required value={branchLocation.city} onChange={e=>setBranchLocation(v=>({...v,city:e.target.value}))} placeholder="e.g. Thika, Ruiru, Westlands" className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 outline-none focus:border-cyan-400"/></label><label className="text-xs font-bold text-slate-500">Latitude<input value={branchLocation.latitude} onChange={e=>setBranchLocation(v=>({...v,latitude:e.target.value}))} placeholder="-1.286389" className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 outline-none focus:border-cyan-400"/></label><label className="text-xs font-bold text-slate-500">Longitude<input value={branchLocation.longitude} onChange={e=>setBranchLocation(v=>({...v,longitude:e.target.value}))} placeholder="36.817223" className="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 outline-none focus:border-cyan-400"/></label><div className="flex flex-wrap items-center gap-3 md:col-span-2"><button disabled={locationBusy} className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-black text-white disabled:opacity-50">{locationBusy?'Saving…':'Save branch location'}</button>{locationNotice&&<span className="text-xs font-semibold text-cyan-800">{locationNotice}</span>}</div></form></section>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {stats.map((stat, i) => (
            <div key={i} className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-5 hover:shadow-md transition-shadow">
              <div className={`${stat.color} p-4 rounded-2xl`}>{stat.icon}</div>
              <div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">{stat.label}</p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-2xl font-black text-slate-900">{stat.value}</h3>
                  <span className="text-[10px] font-black text-emerald-600 uppercase tracking-wider">{stat.change}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Revenue Table */}
          <div className="lg:col-span-2 bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-50 flex justify-between items-center bg-slate-50/30">
              <h2 className="font-black text-slate-800 uppercase text-sm tracking-tighter">Recent Revenue</h2>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search name or plate..." 
                  className="pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-100 transition-all"
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-400 text-[10px] font-black uppercase tracking-widest">
                  <tr>
                    <th className="px-6 py-4">Customer / Plate</th>
                    <th className="px-6 py-4">Service</th>
                    <th className="px-6 py-4">Amount</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {bookings
                    .filter(b => b.customerName.toLowerCase().includes(searchTerm.toLowerCase()) || b.licensePlate.includes(searchTerm.toUpperCase()))
                    .map((tx) => (
                    <tr key={tx._id} className="hover:bg-blue-50/30 transition-colors group">
                      <td className="px-6 py-4">
                        <div className="font-black text-slate-800">{tx.customerName}</div>
                        <div className="text-[10px] font-mono font-bold text-blue-500 uppercase">{tx.licensePlate}</div>
                      </td>
                      <td className="px-6 py-4 text-slate-500 font-bold text-sm">{tx.service}</td>
                      <td className="px-6 py-4 font-black text-slate-900">Ksh {tx.totalPrice}</td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                          tx.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 
                          tx.status === 'in-progress' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center gap-2">
                          <button onClick={() => setViewingDetails(tx)} className="p-2 hover:bg-blue-100 text-blue-600 rounded-lg transition-all">
                            <Eye className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(tx._id)} className="p-2 hover:bg-red-100 text-red-600 rounded-lg transition-all">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-100 bg-white p-8 shadow-sm">
            <h2 className="mb-4 text-sm font-black uppercase tracking-tight text-slate-800">Operations summary</h2>
            <p className="text-sm leading-7 text-slate-500">Live counts from the booking database. Staff performance scores are not shown because verified staff activity tracking has not been implemented.</p>
            <div className="mt-6 space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Awaiting / arrived</span><strong>{bookings.filter(b => ['pending', 'arrived'].includes(b.status)).length}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">In progress</span><strong>{bookings.filter(b => b.status === 'in-progress').length}</strong></div>
              <div className="flex justify-between"><span className="text-slate-500">Completed</span><strong>{bookings.filter(b => b.status === 'completed').length}</strong></div>
            </div>
          </div>
        </div>

        {/* 🔍 Details Modal */}
        {viewingDetails && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
            <div className="bg-white rounded-[40px] p-10 max-w-md w-full shadow-2xl animate-in zoom-in duration-200 border-t-8 border-blue-600">
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h2 className="text-3xl font-black text-slate-900">Booking Info</h2>
                  <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">Transaction: #{viewingDetails._id.slice(-6)}</p>
                </div>
                <button onClick={() => setViewingDetails(null)} className="bg-slate-100 p-2 rounded-full text-slate-400 hover:text-slate-600 transition-all">✕</button>
              </div>
              
              <div className="space-y-6">
                <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                  <span className="text-slate-400 font-black text-[10px] uppercase tracking-widest">Customer</span>
                  <span className="font-black text-slate-800">{viewingDetails.customerName}</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                  <span className="text-slate-400 font-black text-[10px] uppercase tracking-widest">License Plate</span>
                  <span className="font-black text-blue-600 bg-blue-50 px-3 py-1 rounded-lg font-mono">{viewingDetails.licensePlate}</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                  <span className="text-slate-400 font-black text-[10px] uppercase tracking-widest">Phone</span>
                  <span className="font-black text-slate-800">{viewingDetails.phone || 'N/A'}</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                  <span className="text-slate-400 font-black text-[10px] uppercase tracking-widest">Amount Paid</span>
                  <span className="font-black text-emerald-600 text-xl">Ksh {viewingDetails.totalPrice}</span>
                </div>
              </div>

              <button 
                onClick={() => setViewingDetails(null)}
                className="w-full mt-10 bg-slate-900 text-white py-5 rounded-2xl font-black hover:bg-slate-800 transition-all shadow-xl shadow-slate-200"
              >
                Close Transaction
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default AdminDashboard;