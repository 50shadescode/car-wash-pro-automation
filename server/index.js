require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { assertSupabaseConfig, dbRequest } = require('./lib/supabase');
const authRoutes = require('./routes/authRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const platformRoutes = require('./routes/platformRoutes');
const discoveryRoutes = require('./routes/discoveryRoutes');
const cctvRoutes = require('./routes/cctvRoutes');
const app = express();
app.disable('x-powered-by');
app.use((req,res,next) => {
  res.setHeader('X-Content-Type-Options','nosniff'); res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer'); res.setHeader('Permissions-Policy','camera=(self), microphone=(), geolocation=(self)');
  next();
});
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map(v=>v.trim()).filter(Boolean);
app.use(cors({origin:allowedOrigins}));
app.use(express.json({limit:'100kb'}));
const attempts = new Map();
app.use('/api/auth/login',(req,res,next)=>{
  const key=req.ip||req.socket.remoteAddress||'unknown', now=Date.now(), current=attempts.get(key);
  if(current&&current.resetAt>now&&current.count>=10) return res.status(429).json({msg:'Too many login attempts. Please wait 15 minutes.'});
  if(!current||current.resetAt<=now) attempts.set(key,{count:1,resetAt:now+15*60*1000}); else current.count+=1;
  next();
});
app.use('/api/auth',authRoutes);
app.use('/api/bookings',bookingRoutes);
app.use('/api/platform',platformRoutes);
app.use('/api/discovery',discoveryRoutes);
app.use('/api/cctv',cctvRoutes);
app.get('/api/health',async(req,res)=>{
  try { assertSupabaseConfig(); await dbRequest('bookings?select=id&limit=1'); return res.json({status:'ok',database:'supabase-connected'}); }
  catch(error) { return res.status(503).json({status:'error',database:'supabase-unavailable',message:error.message}); }
});
app.use((err,req,res,next)=>{console.error(err.message);res.status(err.status||500).json({msg:'Unexpected server error.'});});
const PORT=process.env.PORT||5000;
function start(){assertSupabaseConfig();app.listen(PORT,()=>console.log(`AquaDrive API listening on port ${PORT}`));}
if(require.main===module){try{start();}catch(error){console.error('Startup failed:',error.message);process.exit(1);}}
module.exports=app;
