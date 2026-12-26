import { chromium } from '../client/node_modules/playwright/index.mjs';
import fs from 'node:fs/promises';

const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const out = 'aquadrive-screenshots';
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1680, height: 1150 }, deviceScaleFactor: 2 });
const sampleWash = { id:'wash-1',name:'Aqua Shine Car Care',slug:'aqua-shine',phone:'+254712345678',branch_count:1,starting_price_kes:500,distance_km:2.4,nearest_branch:{id:'branch-1',name:'Westlands Branch',address:'Waiyaki Way, near Sarit Centre',city:'Westlands, Nairobi',latitude:-1.2676,longitude:36.8108,distance_km:2.4},branches:[{id:'branch-1',name:'Westlands Branch',address:'Waiyaki Way, near Sarit Centre',city:'Westlands, Nairobi',latitude:-1.2676,longitude:36.8108,is_active:true}],services:[{id:'svc-1',name:'Exterior Wash',price_kes:500,duration_minutes:25,is_active:true},{id:'svc-2',name:'Full Body Wash',price_kes:1200,duration_minutes:50,is_active:true},{id:'svc-3',name:'Interior Detailing',price_kes:1800,duration_minutes:75,is_active:true}]};
const bookings=[{_id:'b-1',customerName:'Kevin Mwangi',email:'kevin@example.com',phone:'0712345678',licensePlate:'KDA 214A',vehicleType:'SUV',service:'Full Body Wash',totalPrice:1200,status:'in-progress',paymentStatus:'paid',date:'2026-12-27',time:'10:30 AM'},{_id:'b-2',customerName:'Grace Wanjiku',email:'grace@example.com',phone:'0722334455',licensePlate:'KCB 482D',vehicleType:'Sedan',service:'Exterior Wash',totalPrice:500,status:'pending',paymentStatus:'pending',date:'2026-12-27',time:'11:00 AM'},{_id:'b-3',customerName:'Brian Otieno',email:'brian@example.com',phone:'0700112233',licensePlate:'KDA 902M',vehicleType:'Hatchback',service:'Interior Detailing',totalPrice:1800,status:'completed',paymentStatus:'paid',date:'2026-12-27',time:'09:15 AM'}];
const overview={summary:{total:8,active:6,pending:1,suspended:1},packages:[{code:'standard',name:'Standard',monthly_price_kes:1500,cctv_capture_enabled:false,description:'Essential booking and wash-floor management for independent car washes.'},{code:'professional',name:'Professional',monthly_price_kes:2500,cctv_capture_enabled:true,description:'Advanced operations with CCTV capture entitlement.'}],tenants:[{id:'t-1',name:'Aqua Shine Car Care',owner_email:'owner@aquashine.co.ke',slug:'aqua-shine',package_code:'professional',subscription_status:'active'},{id:'t-2',name:'BlueWave Auto Spa',owner_email:'hello@bluewave.co.ke',slug:'bluewave',package_code:'standard',subscription_status:'pending_payment'},{id:'t-3',name:'Prime Auto Wash',owner_email:'team@primewash.co.ke',slug:'prime-auto',package_code:'standard',subscription_status:'suspended'}]};
const branch=sampleWash.nearest_branch;
async function mockApi(route){
 const req=route.request(),url=new URL(req.url()),path=url.pathname.replace('/api','');
 let data={};
 if(path==='/discovery/car-washes')data={carWashes:[sampleWash,{...sampleWash,id:'wash-2',name:'BlueWave Auto Spa',slug:'bluewave',distance_km:5.8,starting_price_kes:650,nearest_branch:{...branch,id:'branch-2',name:'Kilimani Branch',city:'Kilimani, Nairobi',latitude:-1.2921,longitude:36.7836,distance_km:5.8}}],count:2,search:{nearby:false,radiusKm:25}};
 else if(path==='/bookings/services')data={tenant:{name:sampleWash.name,slug:sampleWash.slug,phone:sampleWash.phone,branch},services:sampleWash.services};
 else if(path==='/bookings')data=bookings;
 else if(path==='/discovery/my-branch')data={branch};
 else if(path==='/platform/overview')data=overview;
 else if(path==='/auth/me')data={entitlements:{cctvCaptureEnabled:false}};
 else if(path==='/auth/login')data={token:'preview',refreshToken:'preview-refresh',user:{role:'owner',name:'Preview Owner',email:'owner@aquashine.co.ke',tenantId:'t-1'},tenant:{slug:'aqua-shine'}};
 else data={msg:'Preview data only'};
 return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
}
async function capture(name,path,role='none'){
 const page=await context.newPage();
 await page.addInitScript(({role})=>{localStorage.setItem('role',role);localStorage.setItem('tenantSlug','aqua-shine');localStorage.setItem('tenantId','t-1');localStorage.setItem('userName',role==='platform_admin'?'AquaDrive Platform Admin':role==='staff'?'Alex Kamau':'Preview Owner');localStorage.setItem('userEmail','preview@aquadrive.co.ke');localStorage.setItem('token','preview-token');}, {role});
 await page.route('http://localhost:5000/api/**',mockApi);
 await page.route(/https?:\\/\\/(www\\.)?(openstreetmap\\.org|google\\.com)\\/.*/,route=>route.abort());
 await page.goto(base+path,{waitUntil:'domcontentloaded'});
 await page.waitForTimeout(900);
 await page.screenshot({path:out+'/'+name+'.png',fullPage:true,animations:'disabled'});
 await page.close();
}
try{
 await capture('01-landing-page','/');
 await capture('02-customer-discovery-and-map','/discover');
 await capture('03-customer-booking','/customer?tenant=aqua-shine');
 await capture('04-business-signup','/signup');
 await capture('05-team-login','/login');
 await capture('06-staff-workstation','/staff','staff');
 await capture('07-business-admin-dashboard','/admin','owner');
 await capture('08-platform-admin-dashboard','/platform','platform_admin');
 await capture('09-professional-cctv-plan-gate','/simulator','owner');
}finally{await browser.close();}
