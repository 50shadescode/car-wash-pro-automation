require('dotenv').config();
const { assertSupabaseConfig, authRequest, dbRequest } = require('./lib/supabase');
async function createStaff() {
  try {
    assertSupabaseConfig();
    const name=process.env.STAFF_NAME||'CarWash Staff';
    const email=(process.env.STAFF_EMAIL||'').trim().toLowerCase();
    const password=process.env.STAFF_PASSWORD||'';
    if(!email||password.length<10) throw new Error('Set STAFF_EMAIL and a unique STAFF_PASSWORD (at least 10 characters) in server/.env.');
    const user=await authRequest('admin/users',{method:'POST',admin:true,body:{email,password,email_confirm:true,user_metadata:{name}}});
    await dbRequest('profiles',{method:'POST',body:{id:user.id,name,email,role:'staff'}});
    process.stdout.write(`Supabase staff account created: ${email}\n`);
  } catch(error) {
    console.error('Staff setup failed:',error.message);
    process.exitCode=1;
  }
}
createStaff();
