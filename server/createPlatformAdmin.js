require('dotenv').config();
const {assertSupabaseConfig,authRequest,dbRequest}=require('./lib/supabase');
async function createPlatformAdmin(){
 try{
  assertSupabaseConfig();
  const name=process.env.PLATFORM_ADMIN_NAME||'AquaDrive Platform Administrator';
  const email=(process.env.PLATFORM_ADMIN_EMAIL||'').trim().toLowerCase();
  const password=process.env.PLATFORM_ADMIN_PASSWORD||'';
  if(!email||password.length<14)throw new Error('Set PLATFORM_ADMIN_EMAIL and a unique PLATFORM_ADMIN_PASSWORD of at least 14 characters.');
  const existing=await dbRequest('profiles?email=eq.'+encodeURIComponent(email)+'&select=id,role&limit=1');
  if(existing.length){
   if(existing[0].role==='platform_admin'){process.stdout.write('Platform administrator already exists: '+email+'\n');return;}
   throw new Error('An account already uses this email but is not a platform administrator. Use a dedicated platform admin email.');
  }
  const user=await authRequest('admin/users',{method:'POST',admin:true,body:{email,password,email_confirm:true,user_metadata:{name}}});
  await dbRequest('profiles',{method:'POST',body:{id:user.id,name,email,role:'platform_admin',tenant_id:null}});
  process.stdout.write('AquaDrive platform administrator created: '+email+'\n');
 }catch(error){console.error('Platform admin setup failed:',error.message);process.exitCode=1;}
}
createPlatformAdmin();
