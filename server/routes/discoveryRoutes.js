const express=require('express');
const {dbRequest}=require('../lib/supabase');
const {authenticate,authorize}=require('../middleware/auth');
const router=express.Router();
const distanceKm=(a,b,c,d)=>{const r=x=>x*Math.PI/180,dl=r(c-a),dn=r(d-b);const h=Math.sin(dl/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(dn/2)**2;return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));};
router.get('/my-branch',authenticate,authorize('owner','admin'),async(req,res)=>{try{const rows=await dbRequest(`branches?tenant_id=eq.${req.user.tenantId}&is_active=eq.true&select=id,name,address,city,latitude,longitude&order=created_at.asc&limit=1`);res.json({branch:rows[0]||null});}catch(e){res.status(500).json({msg:'Unable to load branch location.'});}});
router.patch('/my-branch',authenticate,authorize('owner','admin'),async(req,res)=>{try{const {address,city,latitude,longitude}=req.body||{};if(typeof address!=='string'||typeof city!=='string'||!address.trim()||!city.trim())return res.status(400).json({msg:'Enter the branch street address and town or neighbourhood.'});const lat=latitude===''||latitude==null?null:Number(latitude),lng=longitude===''||longitude==null?null:Number(longitude);if((lat===null)!==(lng===null)||lat!==null&&(!Number.isFinite(lat)||Math.abs(lat)>90)||lng!==null&&(!Number.isFinite(lng)||Math.abs(lng)>180))return res.status(400).json({msg:'Enter valid map coordinates, or leave both coordinates empty.'});const branches=await dbRequest(`branches?tenant_id=eq.${req.user.tenantId}&is_active=eq.true&select=id&order=created_at.asc&limit=1`);if(!branches.length)return res.status(404).json({msg:'No active branch is configured for this car wash.'});const rows=await dbRequest(`branches?id=eq.${branches[0].id}&tenant_id=eq.${req.user.tenantId}`,{method:'PATCH',body:{address:address.trim(),city:city.trim(),latitude:lat,longitude:lng}});res.json({msg:'Branch location saved. It will appear in customer discovery.',branch:rows[0]});}catch(e){console.error('Branch location update failed:',e.message);res.status(500).json({msg:'Unable to save branch location.'});}});
router.get('/car-washes',async(req,res)=>{
 try{
  const rows=await dbRequest('tenants?subscription_status=eq.active&public_listing=eq.true&deleted_at=is.null&select=id,name,slug,phone,branches(id,name,address,city,latitude,longitude,is_active),tenant_services(id,name,price_kes,duration_minutes,is_active)&order=name.asc&limit=200');
  const q=String(req.query.q||'').trim().toLowerCase();
  const lat=Number(req.query.lat),lng=Number(req.query.lng),hasLocation=Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180;
  const radius=Math.min(Math.max(Number(req.query.radius)||25,1),100);
  const results=rows.map(t=>{
   const branches=(t.branches||[]).filter(b=>b.is_active);
   const services=(t.tenant_services||[]).filter(s=>s.is_active);
   const branchDistances=branches.map(b=>({...b,distance_km:hasLocation&&b.latitude!=null&&b.longitude!=null?distanceKm(lat,lng,Number(b.latitude),Number(b.longitude)):null}));
   const located=branchDistances.filter(b=>b.latitude!=null&&b.longitude!=null);
   const nearest=located.sort((a,b)=>(a.distance_km??Infinity)-(b.distance_km??Infinity))[0]||branches[0]||null;
   return {id:t.id,name:t.name,slug:t.slug,phone:t.phone,branches:branchDistances,services,starting_price_kes:services.length?Math.min(...services.map(s=>s.price_kes)):null,branch_count:branches.length,nearest_branch:nearest,distance_km:nearest?.distance_km??null};
  }).filter(t=>t.branches.length&&t.services.length)
    .filter(t=>!q||[t.name,...t.branches.flatMap(b=>[b.name,b.address,b.city])].filter(Boolean).join(' ').toLowerCase().includes(q))
    .filter(t=>!hasLocation||t.distance_km==null||t.distance_km<=radius)
    .sort((a,b)=>hasLocation?(a.distance_km??Infinity)-(b.distance_km??Infinity):a.name.localeCompare(b.name));
  res.json({carWashes:results,search:{query:q,nearby:hasLocation,radiusKm:radius},count:results.length});
 }catch(error){console.error('Public car wash directory failed:',error.message);res.status(500).json({msg:'Unable to load car washes right now.'});}
});
module.exports=router;
