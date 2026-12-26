const {dbRequest}=require('../lib/supabase');
const packages=[
 {code:'standard',name:'Standard',monthlyPriceKes:1500,cctvCaptureEnabled:false},
 {code:'professional',name:'Professional',monthlyPriceKes:2500,cctvCaptureEnabled:true}
];
exports.overview=async(req,res)=>{
 try{
  const [tenants,plans]=await Promise.all([
   dbRequest('tenants?select=id,name,slug,owner_email,phone,package_code,subscription_status,subscription_started_at,subscription_renews_at,created_at,deleted_at&deleted_at=is.null&order=created_at.desc'),
   dbRequest('subscription_packages?select=code,name,monthly_price_kes,cctv_capture_enabled,description,is_available&order=monthly_price_kes.asc')
  ]);
  return res.json({tenants,packages:plans.map(p=>({...p,monthlyPriceKes:p.monthly_price_kes,cctvCaptureEnabled:p.cctv_capture_enabled})),summary:{total:tenants.length,active:tenants.filter(t=>t.subscription_status==='active').length,pending:tenants.filter(t=>t.subscription_status==='pending_payment').length,suspended:tenants.filter(t=>t.subscription_status==='suspended').length}});
 }catch(e){console.error('Platform overview failed:',e.message);return res.status(500).json({msg:'Unable to load platform data.'});}
};
exports.assignPackage=async(req,res)=>{
 try{
  const {packageCode}=req.body||{};
  if(!['standard','professional'].includes(packageCode))return res.status(400).json({msg:'Choose Standard or Professional.'});
  const tenants=await dbRequest(`tenants?id=eq.${req.params.id}&deleted_at=is.null&select=id,subscription_status&limit=1`);
  if(!tenants.length)return res.status(404).json({msg:'Car wash not found.'});
  const plan=packages.find(p=>p.code===packageCode);
  const rows=await dbRequest(`tenants?id=eq.${req.params.id}`,{method:'PATCH',body:{package_code:packageCode,plan:packageCode==='professional'?'growth':'starter'}});
  await dbRequest('tenant_subscriptions',{method:'POST',body:{tenant_id:req.params.id,package_code:packageCode,status:tenants[0].subscription_status==='active'?'active':'pending',amount_kes:plan.monthlyPriceKes}});
  return res.json({msg:`${plan.name} package assigned.`,tenant:rows[0]});
 }catch(e){console.error('Package assignment failed:',e.message);return res.status(500).json({msg:'Unable to change package.'});}
};
exports.setStatus=async(req,res)=>{
 try{
  const {status}=req.body||{};
  if(!['active','suspended','cancelled','past_due','pending_payment'].includes(status))return res.status(400).json({msg:'Invalid subscription status.'});
  const existing=await dbRequest(`tenants?id=eq.${req.params.id}&deleted_at=is.null&select=id,package_code&limit=1`);
  if(!existing.length)return res.status(404).json({msg:'Car wash not found.'});
  const patch={subscription_status:status,suspended_at:status==='suspended'?new Date().toISOString():null};
  if(status==='active'){patch.subscription_started_at=new Date().toISOString();patch.subscription_renews_at=new Date(Date.now()+30*86400000).toISOString();}
  const rows=await dbRequest(`tenants?id=eq.${req.params.id}`,{method:'PATCH',body:patch});
  await dbRequest('tenant_subscriptions',{method:'POST',body:{tenant_id:req.params.id,package_code:existing[0].package_code,status:status==='pending_payment'?'pending':status,amount_kes:existing[0].package_code==='professional'?2500:1500,started_at:status==='active'?new Date().toISOString():null,current_period_start:status==='active'?new Date().toISOString():null,current_period_end:status==='active'?new Date(Date.now()+30*86400000).toISOString():null}});
  return res.json({msg:'Car wash subscription status updated.',tenant:rows[0]});
 }catch(e){console.error('Subscription status update failed:',e.message);return res.status(500).json({msg:'Unable to update subscription status.'});}
};
exports.removeTenant=async(req,res)=>{
 try{
  const {confirmName}=req.body||{};
  const rows=await dbRequest(`tenants?id=eq.${req.params.id}&deleted_at=is.null&select=id,name&limit=1`);
  if(!rows.length)return res.status(404).json({msg:'Car wash not found.'});
  if(confirmName!==rows[0].name)return res.status(400).json({msg:'Type the exact car wash name to confirm removal.'});
  await dbRequest(`tenants?id=eq.${req.params.id}`,{method:'PATCH',body:{deleted_at:new Date().toISOString(),subscription_status:'cancelled'}});
  return res.json({msg:'Car wash archived. Its operational records are retained for audit and recovery.'});
 }catch(e){console.error('Tenant archive failed:',e.message);return res.status(500).json({msg:'Unable to archive car wash.'});}
};
