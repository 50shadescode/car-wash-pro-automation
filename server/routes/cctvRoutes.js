const express = require('express');
const crypto = require('crypto');
const { dbRequest } = require('../lib/supabase');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const tenantRoles = ['owner','admin','staff'];
const platePattern = /^[A-Z0-9 -]{2,15}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const normalizePlate = value => String(value || '').toUpperCase().replace(/\s+/g,' ').trim();
const nairobiDate = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const tokenHash = value => crypto.createHash('sha256').update(value).digest('hex');
const serializeIntake = row => ({id:row.id,licensePlate:row.license_plate,status:row.status,arrivalDate:row.arrival_date,createdAt:row.created_at,cameraId:row.camera_id});
const serializeDetection = row => ({id:row.id,licensePlate:row.license_plate,confidence:Number(row.confidence),capturedAt:row.captured_at,outcome:row.outcome,cameraId:row.camera_id});

async function assertCctvEntitlement(tenantId) {
  const rows = await dbRequest(`tenants?id=eq.${tenantId}&select=id,package_code,subscription_status&limit=1`);
  const tenant = rows[0];
  if (!tenant || tenant.subscription_status !== 'active') return {ok:false,status:402,msg:'An active AquaDrive subscription is required.'};
  const plans = await dbRequest(`subscription_packages?code=eq.${tenant.package_code}&select=cctv_capture_enabled&limit=1`);
  if (!plans[0]?.cctv_capture_enabled) return {ok:false,status:403,msg:'CCTV smart check-in requires the Professional package.'};
  return {ok:true};
}

async function recordDetection({camera,plate,confidence,capturedAt}) {
  const tenantId = camera.tenant_id;
  const cleanPlate = normalizePlate(plate);
  if (!platePattern.test(cleanPlate)) return {status:400,body:{msg:'The detected registration plate is invalid.'}};
  const score = Number(confidence);
  if (!Number.isFinite(score) || score < 0 || score > 1) return {status:400,body:{msg:'Confidence must be between 0 and 1.'}};
  const stamp = capturedAt && !Number.isNaN(Date.parse(capturedAt)) ? new Date(capturedAt).toISOString() : new Date().toISOString();
  const day = nairobiDate();

  if (score < 0.82) {
    const rows = await dbRequest('vehicle_detections',{method:'POST',body:{tenant_id:tenantId,camera_id:camera.id,license_plate:cleanPlate,confidence:score,captured_at:stamp,outcome:'needs_review'}});
    return {status:201,body:{msg:'Plate read saved for manual review.',detection:serializeDetection(rows[0]),matched:false}};
  }

  const bookings = await dbRequest(`bookings?tenant_id=eq.${tenantId}&branch_id=eq.${camera.branch_id}&license_plate=eq.${encodeURIComponent(cleanPlate)}&booking_date=eq.${day}&status=eq.pending&select=*&order=created_at.asc&limit=1`);
  if (bookings.length) {
    const matched = bookings[0];
    const updated = await dbRequest(`bookings?id=eq.${matched.id}&tenant_id=eq.${tenantId}&status=eq.pending`,{method:'PATCH',body:{status:'arrived'}});
    if (updated.length) {
      const detections = await dbRequest('vehicle_detections',{method:'POST',body:{tenant_id:tenantId,camera_id:camera.id,license_plate:cleanPlate,confidence:score,captured_at:stamp,outcome:'matched_booking',matched_booking_id:matched.id}});
      return {status:201,body:{msg:'Existing booking matched and vehicle checked in.',matched:true,booking:{id:updated[0].id,customerName:updated[0].customer_name,licensePlate:updated[0].license_plate,service:updated[0].service},detection:serializeDetection(detections[0])}};
    }
  }

  const existing = await dbRequest(`walk_in_intakes?tenant_id=eq.${tenantId}&license_plate=eq.${encodeURIComponent(cleanPlate)}&arrival_date=eq.${day}&status=eq.needs_details&select=*&limit=1`);
  let intake = existing[0];
  if (!intake) {
    const rows = await dbRequest('walk_in_intakes',{method:'POST',body:{tenant_id:tenantId,branch_id:camera.branch_id,camera_id:camera.id,license_plate:cleanPlate,arrival_date:day,status:'needs_details'}});
    intake = rows[0];
  }
  const detections = await dbRequest('vehicle_detections',{method:'POST',body:{tenant_id:tenantId,camera_id:camera.id,license_plate:cleanPlate,confidence:score,captured_at:stamp,outcome:'walk_in',intake_id:intake.id}});
  return {status:201,body:{msg:existing.length?'Walk-in arrival already awaiting details.':'No booking found. A provisional walk-in has been created.',matched:false,intake:serializeIntake(intake),detection:serializeDetection(detections[0])}};
}

// Camera/NVR edge agents use this endpoint. The token is shown once when a camera is registered.
router.post('/ingest/:cameraId',async(req,res)=>{
  try{
    if(!uuidPattern.test(req.params.cameraId))return res.status(400).json({msg:'Invalid camera ID.'});
    const rawToken=req.get('x-camera-token')||'';
    if(rawToken.length<32)return res.status(401).json({msg:'Camera authentication failed.'});
    const cameras=await dbRequest(`camera_devices?id=eq.${req.params.cameraId}&token_hash=eq.${tokenHash(rawToken)}&is_active=eq.true&select=id,tenant_id,branch_id&limit=1`);
    const camera=cameras[0];
    if(!camera)return res.status(401).json({msg:'Camera authentication failed.'});
    const entitlement=await assertCctvEntitlement(camera.tenant_id);
    if(!entitlement.ok)return res.status(entitlement.status).json({msg:entitlement.msg});
    const result=await recordDetection({camera,plate:req.body?.plate,confidence:req.body?.confidence,capturedAt:req.body?.capturedAt});
    await dbRequest(`camera_devices?id=eq.${camera.id}`,{method:'PATCH',body:{last_seen_at:new Date().toISOString()}});
    return res.status(result.status).json(result.body);
  }catch(error){console.error('CCTV ingest failed:',error.message);return res.status(500).json({msg:'Unable to process camera detection.'});}
});

router.use(authenticate,authorize(...tenantRoles));
router.use(async(req,res,next)=>{
  try{const entitlement=await assertCctvEntitlement(req.user.tenantId);if(!entitlement.ok)return res.status(entitlement.status).json({msg:entitlement.msg});return next();}
  catch(error){console.error('CCTV entitlement check failed:',error.message);return res.status(500).json({msg:'Unable to verify CCTV entitlement.'});}
});

router.get('/overview',async(req,res)=>{
  try{
    const tenantId=req.user.tenantId;
    const [cameras,detections,intakes,services]=await Promise.all([
      dbRequest(`camera_devices?tenant_id=eq.${tenantId}&select=id,name,location,is_active,last_seen_at,created_at&order=created_at.desc`),
      dbRequest(`vehicle_detections?tenant_id=eq.${tenantId}&select=*&order=created_at.desc&limit=30`),
      dbRequest(`walk_in_intakes?tenant_id=eq.${tenantId}&status=eq.needs_details&select=*&order=created_at.desc&limit=50`),
      dbRequest(`tenant_services?tenant_id=eq.${tenantId}&is_active=eq.true&select=name,price_kes,vehicle_types&order=sort_order.asc`)
    ]);
    return res.json({cameras,detections:detections.map(serializeDetection),intakes:intakes.map(serializeIntake),services});
  }catch(error){console.error('CCTV overview failed:',error.message);return res.status(500).json({msg:'Unable to load smart check-in data.'});}
});

router.post('/cameras',authorize('owner','admin'),async(req,res)=>{
  try{
    const {name,location}=req.body||{};
    if(typeof name!=='string'||name.trim().length<2||name.trim().length>80)return res.status(400).json({msg:'Camera name must contain 2 to 80 characters.'});
    const branches=await dbRequest(`branches?tenant_id=eq.${req.user.tenantId}&is_active=eq.true&select=id&order=created_at.asc&limit=1`);
    if(!branches.length)return res.status(400).json({msg:'Create an active branch before connecting a camera.'});
    const token=crypto.randomBytes(32).toString('hex');
    const rows=await dbRequest('camera_devices',{method:'POST',body:{tenant_id:req.user.tenantId,branch_id:branches[0].id,name:name.trim(),location:typeof location==='string'?location.trim():null,token_hash:tokenHash(token)}});
    return res.status(201).json({msg:'Camera registered. Copy its secret now; it will not be shown again.',camera:{id:rows[0].id,name:rows[0].name,location:rows[0].location,isActive:rows[0].is_active},cameraToken:token,ingestPath:`/api/cctv/ingest/${rows[0].id}`});
  }catch(error){if(error.code==='23505')return res.status(409).json({msg:'A camera with this name already exists.'});console.error('Camera registration failed:',error.message);return res.status(500).json({msg:'Unable to register camera.'});}
});

router.patch('/cameras/:id',authorize('owner','admin'),async(req,res)=>{
  if(!uuidPattern.test(req.params.id))return res.status(400).json({msg:'Invalid camera ID.'});
  if(typeof req.body?.isActive!=='boolean')return res.status(400).json({msg:'isActive must be true or false.'});
  try{
    const rows=await dbRequest(`camera_devices?id=eq.${req.params.id}&tenant_id=eq.${req.user.tenantId}`,{method:'PATCH',body:{is_active:req.body.isActive}});
    if(!rows.length)return res.status(404).json({msg:'Camera not found in this workspace.'});
    return res.json({msg:'Camera status updated.'});
  }catch(error){return res.status(500).json({msg:'Unable to update camera.'});}
});

router.post('/test-detection',authorize('owner','admin','staff'),async(req,res)=>{
  try{
    const {cameraId,plate,confidence=0.99}=req.body||{};
    if(!uuidPattern.test(cameraId||''))return res.status(400).json({msg:'Select a valid camera first.'});
    const cameras=await dbRequest(`camera_devices?id=eq.${cameraId}&tenant_id=eq.${req.user.tenantId}&is_active=eq.true&select=id,tenant_id,branch_id&limit=1`);
    if(!cameras.length)return res.status(404).json({msg:'Active camera not found in this workspace.'});
    const result=await recordDetection({camera:cameras[0],plate,confidence,capturedAt:new Date().toISOString()});
    return res.status(result.status).json(result.body);
  }catch(error){console.error('Test detection failed:',error.message);return res.status(500).json({msg:'Unable to simulate a detection.'});}
});

router.post('/intakes/:id/complete',authorize('owner','admin','staff'),async(req,res)=>{
  try{
    if(!uuidPattern.test(req.params.id))return res.status(400).json({msg:'Invalid walk-in record.'});
    const {customerName,email,phone,vehicleType,service}=req.body||{};
    if(![customerName,email,phone,vehicleType,service].every(v=>typeof v==='string'&&v.trim()))return res.status(400).json({msg:'Complete customer name, email, phone, vehicle type and wash service.'});
    if(customerName.trim().length<2||customerName.trim().length>100)return res.status(400).json({msg:'Customer name must contain 2 to 100 characters.'});
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))return res.status(400).json({msg:'Enter a valid email address.'});
    if(!/^(?:\+?254|0)\d{9}$/.test(phone.replace(/[\s-]/g,'')))return res.status(400).json({msg:'Enter a valid Kenyan phone number.'});
    if(!['Sedan','SUV','Motorbike'].includes(vehicleType))return res.status(400).json({msg:'Select a valid vehicle type.'});
    const intakes=await dbRequest(`walk_in_intakes?id=eq.${req.params.id}&tenant_id=eq.${req.user.tenantId}&status=eq.needs_details&select=*&limit=1`);
    const intake=intakes[0];if(!intake)return res.status(404).json({msg:'Pending walk-in record not found.'});
    const services=await dbRequest(`tenant_services?tenant_id=eq.${req.user.tenantId}&name=eq.${encodeURIComponent(service.trim())}&is_active=eq.true&select=name,price_kes,vehicle_types&limit=1`);
    if(!services.length)return res.status(400).json({msg:'Select an active wash service from this car wash.'});
    if(!services[0].vehicle_types.includes(vehicleType))return res.status(400).json({msg:'This service is not available for the selected vehicle type.'});
    const now=new Date();
    const bookingRows=await dbRequest('bookings',{method:'POST',body:{tenant_id:req.user.tenantId,branch_id:intake.branch_id,customer_name:customerName.trim(),email:email.trim().toLowerCase(),phone:phone.trim(),vehicle_type:vehicleType,license_plate:intake.license_plate,service:services[0].name,booking_date:nairobiDate(),booking_time:'Walk-in',status:'arrived',total_price:services[0].price_kes,payment_status:'pending'}});
    const updated=await dbRequest(`walk_in_intakes?id=eq.${intake.id}&tenant_id=eq.${req.user.tenantId}&status=eq.needs_details`,{method:'PATCH',body:{status:'completed',completed_booking_id:bookingRows[0].id,completed_at:now.toISOString()}});
    return res.status(201).json({msg:'Walk-in details saved and booking added to the wash queue.',booking:{id:bookingRows[0].id,customerName:bookingRows[0].customer_name,licensePlate:bookingRows[0].license_plate,service:bookingRows[0].service,status:bookingRows[0].status,totalPrice:bookingRows[0].total_price},intake:updated[0]});
  }catch(error){console.error('Walk-in completion failed:',error.message);return res.status(500).json({msg:'Unable to complete this walk-in booking.'});}
});

module.exports=router;
