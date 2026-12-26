const express = require('express');
const { register, login, refresh, me, createWorkspace } = require('../controllers/authController');
const { dbRequest } = require('../lib/supabase');
const { authenticate, authorize } = require('../middleware/auth');
const router = express.Router();
router.post('/workspaces', createWorkspace);
router.post('/register', authenticate, authorize('owner','admin'), register);
router.post('/login', login);
router.post('/refresh', refresh);
router.get('/me', authenticate, me);
router.get('/users', authenticate, authorize('owner','admin'), async (req,res) => {
  try { return res.json(await dbRequest('profiles?tenant_id=eq.${req.user.tenantId}&select=id,name,email,role,created_at&order=created_at.desc')); }
  catch(error) { console.error('Failed to fetch staff list:',error.message); return res.status(500).json({msg:'Failed to fetch staff list.'}); }
});
module.exports = router;
