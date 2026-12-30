import {NextRequest} from 'next/server';import {createHash} from 'node:crypto';import {db} from '@/lib/db';import {requestActor,json,sameOrigin} from '@/lib/auth';import {validUuid} from '@/lib/validation';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Params={params:Promise<{id:string;photoId:string}>};
export async function GET(_req:NextRequest,{params}:Params){const {id,photoId}=await params;if(!validUuid(id)||!validUuid(photoId))return json({error:'Imagen inválida'},400);try{if((await requestActor()).role!=='director')return json({error:'Acceso no autorizado'},403);const q=await db().query('SELECT webp_bytes,sha256 FROM lm_listing_photos WHERE listing_id=$1 AND id=$2',[id,photoId]);if(!q.rowCount)return json({error:'Imagen no encontrada'},404);const bytes=Buffer.from(q.rows[0].webp_bytes);if(createHash('sha256').update(bytes).digest('hex')!==q.rows[0].sha256)return json({error:'Integridad de imagen inválida'},409);return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})}catch{return json({error:'Imagen no disponible'},503)}}
export async function PATCH(req:NextRequest,{params}:Params){
 if(!sameOrigin(req))return json({error:'Origen no autorizado'},403);
 const {id,photoId}=await params;if(!validUuid(id)||!validUuid(photoId))return json({error:'Imagen inválida'},400);
 try{const actor=await requestActor(),d=await req.json();if(actor.role!=='director')return json({error:'Acceso no autorizado'},403);
 if(!['retire','restore'].includes(d?.action)||d.confirmed!==true||!Number.isInteger(d.expectedRevision)||d.expectedRevision<1||(d.action==='restore'&&d.rightsConfirmed!==true))return json({error:'Confirma la acción y, al recuperar, revisa los derechos de difusión'},400);
 const c=await db().connect();try{
  await c.query('BEGIN');const parent=(await c.query('SELECT status,revision FROM lm_public_listings WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!parent){await c.query('ROLLBACK');return json({error:'Ficha no encontrada'},404)}
  if(parent.status==='published'||parent.revision!==d.expectedRevision){await c.query('ROLLBACK');return json({error:'Retira la ficha publicada o actualiza la revisión antes de modificar fotos'},409)}
  const existing=(await c.query('SELECT retired_at,sha256,edited FROM lm_listing_photos WHERE listing_id=$1 AND id=$2 FOR UPDATE',[id,photoId])).rows[0];if(!existing){await c.query('ROLLBACK');return json({error:'Imagen no encontrada'},404)}
  const retire=d.action==='retire';if(retire===Boolean(existing.retired_at)){await c.query('ROLLBACK');return json({error:'La imagen ya tiene el estado solicitado'},409)}
  if(!retire){const count=await c.query('SELECT count(*)::int n FROM lm_listing_photos WHERE listing_id=$1 AND retired_at IS NULL',[id]);if(count.rows[0].n>=20){await c.query('ROLLBACK');return json({error:'Máximo 20 fotos activas por ficha'},409)}}
  const {rows}=await c.query('UPDATE lm_listing_photos SET retired_at=CASE WHEN $3 THEN now() ELSE NULL END,retired_by=CASE WHEN $3 THEN $4 ELSE NULL END WHERE listing_id=$1 AND id=$2 RETURNING id,retired_at,sha256',[id,photoId,retire,actor.username]);const revised=(await c.query('UPDATE lm_public_listings SET revision=revision+1 WHERE id=$1 RETURNING revision',[id])).rows[0];
  await c.query("INSERT INTO activity_log(actor,action,details) VALUES($1,$2,$3::jsonb)",[actor.username,retire?'listing_photo.retired':'listing_photo.restored',JSON.stringify({listingId:id,photoId,sha256:existing.sha256,edited:existing.edited,previousRevision:parent.revision,revision:revised.revision,previousRetiredAt:existing.retired_at,retiredAt:rows[0].retired_at,rightsConfirmed:retire?undefined:true})]);await c.query('COMMIT');return json({...rows[0],revision:revised.revision});
 }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 }catch{return json({error:'No se pudo actualizar la imagen'},503)}
}
