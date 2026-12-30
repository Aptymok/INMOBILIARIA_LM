import {NextRequest} from 'next/server';
import {db} from '@/lib/db';
import {digest,json,sameOrigin} from '@/lib/auth';
import {validCategories} from '@/lib/categories';
import {intakeConfig} from '@/lib/intake';
import {limited,validUuid,contactFieldError} from '@/lib/validation';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(){return json(intakeConfig())}
export async function POST(req:NextRequest){
 const config=intakeConfig();
 if(!config.enabled)return json({error:'El formulario no está habilitado. Llama para solicitar una cita.'},503);
 if(!sameOrigin(req))return json({error:'Origen no autorizado'},403);
 try{
  const raw=await req.text();if(raw.length>5000)return json({error:'Solicitud demasiado extensa'},413);
  let d;try{d=JSON.parse(raw)}catch{return json({error:'Datos inválidos'},400)}
  if(!d||typeof d!=='object'||Array.isArray(d))return json({error:'Datos inválidos'},400);
  const name=limited(d.name,180),email=limited(d.email,200).toLowerCase(),phone=limited(d.phone,50).replace(/[()\s-]/g,''),interest=limited(d.interest,1000);
  if(!name||!email&&!phone||email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||phone&&!/^\+?[0-9]{7,15}$/.test(phone)||!validCategories(d.categories)||!d.categories.length||d.consent!==true||typeof d.operationId!=='string'||!validUuid(d.operationId)||d.listingId!=null&&(typeof d.listingId!=='string'||!validUuid(d.listingId)))return json({error:'Completa nombre, contacto, servicio y consentimiento'},400);
  const fieldError=contactFieldError(name,phone,email);if(fieldError)return json({error:fieldError},400);
  // Pin the precise notice displayed by the browser; stale/missing notice never reaches a DB write.
  if(!config.noticeFingerprint||d.noticeFingerprint!==config.noticeFingerprint)return json({error:'El aviso de privacidad cambió. Revisa el aviso vigente y vuelve a otorgar tu consentimiento.',code:'NOTICE_CHANGED'},409);
  const operationId=d.operationId.toLowerCase(),listingId=d.listingId?.toLowerCase()||null;
  // The same normalized payload, not just the same ID, defines a retry.
  const requestFingerprint=digest(JSON.stringify([name,email,phone,[...d.categories].sort(),interest,listingId,config.noticeFingerprint,true]));
  const pool=db(),idKey=digest(email+'|'+phone);
  const c=await pool.connect();
  try{
   await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(73421,1)');
   const old=await c.query('SELECT request_fingerprint FROM lm_lead_requests WHERE operation_id=$1',[operationId]);
   if(old.rowCount){
    // Older rows have no proven request fingerprint; do not accept them as verified retries.
    if(old.rows[0].request_fingerprint!==requestFingerprint){await c.query('ROLLBACK');return json({error:'La referencia de solicitud ya existe con datos distintos. Revisa tu solicitud antes de reenviarla.',code:'OPERATION_CONFLICT'},409)}
    await c.query('COMMIT');return json({received:true},200);
   }
   const rate=await c.query(`INSERT INTO lm_login_limits(bucket,attempts) VALUES($1,1),('lead:global',1) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN lm_login_limits.window_start<now()-interval '5 minutes' THEN 1 ELSE lm_login_limits.attempts+1 END,window_start=CASE WHEN lm_login_limits.window_start<now()-interval '5 minutes' THEN now() ELSE lm_login_limits.window_start END RETURNING bucket,attempts`,['lead:'+idKey]);
   if(rate.rows.some(r=>Number(r.attempts)>(r.bucket==='lead:global'?150:8))){await c.query('COMMIT');return json({error:'Demasiadas solicitudes. Intenta en unos minutos.'},429)}
   if(listingId){
    await c.query("SELECT p.id FROM properties p JOIN lm_public_listings l ON l.property_id=p.id WHERE l.id=$1 FOR SHARE OF p,l",[listingId]);
    const l=await c.query("SELECT property_id,operation FROM lm_live_listings WHERE id=$1",[listingId]);
    // Commit only the rate-limit attempt: there are no lead/contact writes yet.
    if(!l.rowCount){await c.query('COMMIT');return json({error:'La propiedad ya no está disponible en el catálogo',code:'LISTING_UNAVAILABLE'},409)}
    const category=l.rows[0].operation==='sale'?'comprador':'arrendatario';if(!d.categories.includes(category)){await c.query('COMMIT');return json({error:'El servicio no corresponde al inmueble'},400)}
   }
   const found=await c.query("SELECT id FROM contacts WHERE (NULLIF($1::text,'') IS NOT NULL AND lower(email)=lower($1)) OR (NULLIF($2::text,'') IS NOT NULL AND regexp_replace(phone,'[()\\s-]','','g')=$2) LIMIT 2",[email,phone]);let contactId:string|null=found.rows.length===1?found.rows[0].id:null;const needsReview=found.rows.length>1;
   if(!found.rows.length){
    const created=await c.query("INSERT INTO contacts(kind,name,email,phone,interest,status,categories,origin_channel) VALUES('prospect',$1,$2,$3,$4,'new',$5,'web') RETURNING id",[name,email,phone,interest,d.categories]);contactId=created.rows[0].id;
    await c.query("INSERT INTO activity_log(contact_id,actor,action,details) VALUES($1,'public-intake','contact.created',$2::jsonb)",[contactId,JSON.stringify({kind:'prospect',origin:'web'})]);
   }
   const lead=await c.query('INSERT INTO lm_lead_requests(operation_id,contact_id,name,email,phone,categories,interest,privacy_notice,needs_review,privacy_notice_version,privacy_controller,privacy_address,privacy_contact,listing_id,privacy_notice_fingerprint,request_fingerprint) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id',[operationId,contactId,name,email,phone,d.categories,interest,config.privacyNotice,needsReview,config.version,config.controller,config.address,config.contact,listingId,config.noticeFingerprint,requestFingerprint]);
   await c.query("INSERT INTO activity_log(contact_id,actor,action,details) VALUES($1,'public-intake','lead.received',$2::jsonb)",[contactId,JSON.stringify({leadId:lead.rows[0].id,needsReview,noticeFingerprint:config.noticeFingerprint})]);
   await c.query('COMMIT');return json({received:true},201);
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 }catch{return json({error:'No se recibió la solicitud. Intenta nuevamente o agenda por teléfono.'},503)}
}
