require('dotenv').config();
const { assertSupabaseConfig, authRequest, dbRequest } = require('./lib/supabase');
async function createStaff() {
  try {
    assertSupabaseConfig();
    const name = process.env.STAFF_NAME || 'Car Wash Staff';
    const email = (process.env.STAFF_EMAIL || '').trim().toLowerCase();
    const password = process.env.STAFF_PASSWORD || '';
    const slug = (process.env.DEFAULT_TENANT_SLUG || '').trim().toLowerCase();
    if (!email || password.length < 10 || !slug) throw new Error('Set STAFF_EMAIL, STAFF_PASSWORD (at least 10 characters) and DEFAULT_TENANT_SLUG in server/.env.');
    const tenants = await dbRequest(`tenants?slug=eq.${encodeURIComponent(slug)}&select=id&limit=1`);
    if (!tenants.length) throw new Error('DEFAULT_TENANT_SLUG does not match an AquaDrive workspace.');
    const user = await authRequest('admin/users', { method:'POST', admin:true, body:{ email, password, email_confirm:true, user_metadata:{ name } } });
    await dbRequest('profiles', { method:'POST', body:{ id:user.id, name, email, role:'staff', tenant_id:tenants[0].id } });
    process.stdout.write(`AquaDrive staff account created for workspace ${slug}: ${email}\n`);
  } catch(error) {
    console.error('Staff setup failed:', error.message);
    process.exitCode = 1;
  }
}
createStaff();
