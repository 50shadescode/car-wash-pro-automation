require('dotenv').config();
const { assertSupabaseConfig, authRequest, dbRequest } = require('./lib/supabase');
async function seedAdmin() {
  try {
    assertSupabaseConfig();
    const name = process.env.ADMIN_NAME || 'Workspace Administrator';
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    const slug = (process.env.DEFAULT_TENANT_SLUG || '').trim().toLowerCase();
    if (!email || password.length < 10 || !slug) throw new Error('Set ADMIN_EMAIL, ADMIN_PASSWORD (at least 10 characters) and DEFAULT_TENANT_SLUG in server/.env.');
    const tenants = await dbRequest(`tenants?slug=eq.${encodeURIComponent(slug)}&select=id&limit=1`);
    if (!tenants.length) throw new Error('DEFAULT_TENANT_SLUG does not match an AquaDrive workspace. Create the workspace first.');
    const user = await authRequest('admin/users', { method:'POST', admin:true, body:{ email, password, email_confirm:true, user_metadata:{ name } } });
    await dbRequest('profiles', { method:'POST', body:{ id:user.id, name, email, role:'admin', tenant_id:tenants[0].id } });
    process.stdout.write(`AquaDrive administrator created for workspace ${slug}: ${email}\n`);
  } catch(error) {
    console.error('Administrator setup failed:', error.message);
    process.exitCode = 1;
  }
}
seedAdmin();
