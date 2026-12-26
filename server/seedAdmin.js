require('dotenv').config();
const { assertSupabaseConfig, authRequest, dbRequest } = require('./lib/supabase');
async function seedAdmin() {
  try {
    assertSupabaseConfig();
    const name=process.env.ADMIN_NAME||'System Administrator';
    const email=(process.env.ADMIN_EMAIL||'').trim().toLowerCase();
    const password=process.env.ADMIN_PASSWORD||'';
    if(!email||password.length<10) throw new Error('Set ADMIN_EMAIL and a unique ADMIN_PASSWORD (at least 10 characters) in server/.env.');
    const user=await authRequest('admin/users',{method:'POST',admin:true,body:{email,password,email_confirm:true,user_metadata:{name}}});
    await dbRequest('profiles',{method:'POST',body:{id:user.id,name,email,role:'admin'}});
    process.stdout.write(`Supabase administrator created: ${email}\n`);
  } catch(error) {
    console.error('Admin setup failed:',error.message);
    process.exitCode=1;
  }
}
seedAdmin();
