const { authRequest, dbRequest } = require('../lib/supabase');
async function authenticate(req,res,next) {
 const header=req.headers.authorization||''; const [scheme,token]=header.split(' ');
 if(scheme!=='Bearer'||!token) return res.status(401).json({msg:'Authentication required.'});
 try {
  const authUser=await authRequest('user',{accessToken:token});
  const rows=await dbRequest(`profiles?id=eq.${encodeURIComponent(authUser.id)}&select=id,name,email,role,tenant_id&limit=1`);
  const profile=rows?.[0];
  if(!profile) return res.status(403).json({msg:'Account profile not found.'});
  if(profile.role==='platform_admin' && profile.tenant_id!==null) return res.status(403).json({msg:'Invalid platform administrator profile.'});
  if(profile.role!=='platform_admin' && !profile.tenant_id) return res.status(403).json({msg:'This account has no active car wash membership.'});
  let entitlement={packageCode:null,cctvCaptureEnabled:false,subscriptionStatus:null};
  if(profile.role!=='platform_admin'){
   const tenantRows=await dbRequest(`tenants?id=eq.${profile.tenant_id}&select=id,package_code,subscription_status,deleted_at&limit=1`);
   const tenant=tenantRows[0];
   if(!tenant||tenant.deleted_at) return res.status(403).json({msg:'This car wash account is no longer available.'});
   if(tenant.subscription_status!=='active') return res.status(402).json({msg:'Your AquaDrive subscription is not active. Contact the platform administrator to activate or renew your package.',subscriptionStatus:tenant.subscription_status});
   const planRows=await dbRequest(`subscription_packages?code=eq.${tenant.package_code}&select=cctv_capture_enabled&limit=1`);
   entitlement={packageCode:tenant.package_code,cctvCaptureEnabled:!!planRows[0]?.cctv_capture_enabled,subscriptionStatus:tenant.subscription_status};
  }
  req.user={id:profile.id,name:profile.name,email:profile.email,role:profile.role,tenantId:profile.tenant_id,...entitlement};
  return next();
 } catch(error) {
  if(error.status===401||error.status===403) return res.status(401).json({msg:'Session expired or invalid. Please sign in again.'});
  console.error('Authentication verification failed:',error.message);
  return res.status(503).json({msg:'Authentication service is temporarily unavailable.'});
 }
}
function authorize(...roles){return(req,res,next)=>{if(!req.user||!roles.includes(req.user.role))return res.status(403).json({msg:'You do not have permission to perform this action.'});return next();};}
module.exports={authenticate,authorize};
