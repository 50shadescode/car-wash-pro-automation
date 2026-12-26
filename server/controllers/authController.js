const { authRequest, dbRequest } = require('../lib/supabase');
function publicUser(profile) { return { id: profile.id, name: profile.name, email: profile.email, role: profile.role, tenantId: profile.tenant_id }; }
async function profileFor(authUser) {
  const rows = await dbRequest(`profiles?id=eq.${encodeURIComponent(authUser.id)}&select=id,name,email,role,tenant_id&limit=1`);
  return rows?.[0] || null;
}
exports.register = async (req, res) => {
  let createdUserId;
  try {
    const { name, email, password } = req.body || {};
    if (![name, email, password].every(v => typeof v === 'string' && v.trim())) return res.status(400).json({ msg: 'Name, email and password are required.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ msg: 'Enter a valid email address.' });
    if (password.length < 10) return res.status(400).json({ msg: 'Password must be at least 10 characters.' });
    const created = await authRequest('admin/users', { method: 'POST', admin: true, body: { email: email.trim().toLowerCase(), password, email_confirm: true, user_metadata: { name: name.trim() } } });
    createdUserId = created.id;
    const rows = await dbRequest('profiles', { method: 'POST', body: { id: created.id, name: name.trim(), email: email.trim().toLowerCase(), role: 'staff', tenant_id: req.user.tenantId } });
    return res.status(201).json({ msg: 'Staff account created.', user: publicUser(rows[0]) });
  } catch (error) {
    if (createdUserId) { try { await authRequest(`admin/users/${createdUserId}`, { method: 'DELETE', admin: true }); } catch {} }
    if (error.code === '23505' || error.status === 422) return res.status(409).json({ msg: 'An account with this email already exists.' });
    console.error('Staff account creation failed:', error.message);
    return res.status(500).json({ msg: 'Unable to create staff account.' });
  }
};
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) return res.status(400).json({ msg: 'Email and password are required.' });
    const session = await authRequest('token?grant_type=password', { method: 'POST', body: { email: email.trim().toLowerCase(), password } });
    const profile = await profileFor(session.user);
    if (!profile || !['platform_admin','owner','admin','staff'].includes(profile.role)) return res.status(403).json({ msg: 'This account is not authorised for AquaDrive access.' });
    const tenantRows = profile.tenant_id ? await dbRequest(`tenants?id=eq.${profile.tenant_id}&select=slug,package_code,subscription_status&limit=1`) : [];
    return res.json({ token: session.access_token, refreshToken: session.refresh_token, expiresIn: session.expires_in, user: publicUser(profile), tenant: tenantRows[0] || null });
  } catch (error) {
    if (error.status === 400 || error.status === 401) return res.status(401).json({ msg: 'Invalid email or password.' });
    console.error('Staff login failed:', error.message);
    return res.status(503).json({ msg: 'Unable to sign in right now.' });
  }
};
exports.refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (typeof refreshToken !== 'string' || !refreshToken) return res.status(400).json({ msg: 'Refresh token is required.' });
    const session = await authRequest('token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: refreshToken } });
    const profile = await profileFor(session.user);
    if (!profile) return res.status(403).json({ msg: 'This account is not authorised for staff access.' });
    return res.json({ token: session.access_token, refreshToken: session.refresh_token, expiresIn: session.expires_in, user: publicUser(profile) });
  } catch { return res.status(401).json({ msg: 'Session expired. Please sign in again.' }); }
};
exports.me = async (req, res) => res.json({ user: publicUser(req.user), entitlements: { packageCode: req.user.packageCode || null, cctvCaptureEnabled: !!req.user.cctvCaptureEnabled, subscriptionStatus: req.user.subscriptionStatus || null } });

exports.createWorkspace = async (req, res) => {
  let authUserId;
  let tenantId;
  try {
    const { name, ownerName, email, password, phone, packageCode = 'standard' } = req.body || {};
    if (!['standard','professional'].includes(packageCode)) return res.status(400).json({ msg: 'Choose Standard or Professional.' });
    if (![name, ownerName, email, password].every(v => typeof v === 'string' && v.trim())) return res.status(400).json({ msg: 'Business name, owner name, email and password are required.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ msg: 'Enter a valid email address.' });
    if (password.length < 10) return res.status(400).json({ msg: 'Password must be at least 10 characters.' });
    const slug = name.trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) + '-' + require('crypto').randomBytes(3).toString('hex');
    const created = await authRequest('admin/users', { method: 'POST', admin: true, body: { email: email.trim().toLowerCase(), password, email_confirm: true, user_metadata: { name: ownerName.trim() } } });
    authUserId = created.id;
    const tenants = await dbRequest('tenants', { method: 'POST', body: { name: name.trim(), slug, owner_email: email.trim().toLowerCase(), phone: typeof phone === 'string' ? phone.trim() : null, package_code: packageCode, subscription_status: 'pending_payment' } });
    tenantId = tenants[0].id;
    await dbRequest('tenant_subscriptions', { method: 'POST', body: { tenant_id: tenantId, package_code: packageCode, status: 'pending', amount_kes: packageCode === 'professional' ? 2500 : 1500 } });
    const branches = await dbRequest('branches', { method: 'POST', body: { tenant_id: tenantId, name: 'Main Branch', code: 'MAIN' } });
    await dbRequest('tenant_services', { method: 'POST', body: [
      { tenant_id: tenantId, name: 'Basic Wash', description: 'Exterior pre-rinse, foam wash, wheel clean and streak-free dry.', price_kes: 800, duration_minutes: 25, sort_order: 1 },
      { tenant_id: tenantId, name: 'Executive Wash', description: 'Exterior wash, cabin vacuum, dashboard wipe-down, glass and tyre finish.', price_kes: 1500, duration_minutes: 50, sort_order: 2 },
      { tenant_id: tenantId, name: 'Full Detail', description: 'Deep interior and exterior refresh for cabin surfaces and vehicle finish.', price_kes: 3000, duration_minutes: 120, sort_order: 3 }
    ] });
    const profiles = await dbRequest('profiles', { method: 'POST', body: { id: authUserId, name: ownerName.trim(), email: email.trim().toLowerCase(), role: 'owner', tenant_id: tenantId } });
    const session = await authRequest('token?grant_type=password', { method: 'POST', body: { email: email.trim().toLowerCase(), password } });
    return res.status(201).json({ msg: 'AquaDrive car wash registered. Activate the subscription to begin operations.', tenant: { id: tenantId, name: name.trim(), slug, branchId: branches[0].id }, token: session.access_token, refreshToken: session.refresh_token, expiresIn: session.expires_in, user: publicUser(profiles[0]) });
  } catch (error) {
    if (tenantId) { try { await dbRequest(`tenants?id=eq.${tenantId}`, { method: 'DELETE' }); } catch {} }
    if (authUserId) { try { await authRequest(`admin/users/${authUserId}`, { method: 'DELETE', admin: true }); } catch {} }
    if (error.code === '23505' || error.status === 422) return res.status(409).json({ msg: 'An account or workspace with those details already exists.' });
    console.error('Workspace creation failed:', error.message);
    return res.status(500).json({ msg: 'Unable to create workspace. Check that the AquaDrive tenant migration has been applied.' });
  }
};
