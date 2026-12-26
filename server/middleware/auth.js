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
  req.user={id:profile.id,name:profile.name,email:profile.email,role:profile.role,tenantId:profile.tenant_id};
  return next();
 } catch(error) {
  if(error.status===401||error.status===403) return res.status(401).json({msg:'Session expired or invalid. Please sign in again.'});
  console.error('Authentication verification failed:',error.message);
  return res.status(503).json({msg:'Authentication service is temporarily unavailable.'});
 }
}
function authorize(...roles){return(req,res,next)=>{if(!req.user||!roles.includes(req.user.role))return res.status(403).json({msg:'You do not have permission to perform this action.'});return next();};}
module.exports={authenticate,authorize};
