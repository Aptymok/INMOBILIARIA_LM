import {NextRequest} from 'next/server';
import {db} from '@/lib/db';
import {json,requestActor,sameOrigin} from '@/lib/auth';
import {validUuid} from '@/lib/validation';
import {exportPlan,lockedListingSource,parseFutureDate,promotionColumns} from '@/lib/listing-promotions';
export const runtime='nodejs';export const dynamic='force-dynamic';

export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(!sameOrigin(req))return json({error:'Origen no autorizado'},403);
 const {id}=await params;if(!validUuid(id))return json({error:'Propuesta inválida'},400);
 try{
  const actor=await requestActor();if(actor.role!=='director')return json({error:'Acceso no autorizado'},403);
  const d=await req.json();if(!d||!['approve','schedule','pause','draft','reschedule_draft','export'].includes(d.action)||d.confirmed!==true||typeof d.expectedSourceVersion!=='string')return json({error:'Acción inválida o sin confirmación. No se puede publicar ni enviar desde esta ruta.'},400);
  const date=d.action==='schedule'||d.action==='reschedule_draft'?parseFutureDate(d.scheduledAt):null;if((d.action==='schedule'||d.action==='reschedule_draft')&&!date)return json({error:'Selecciona una fecha futura válida.'},400);
  const c=await db().connect();try{
   await c.query('BEGIN');
   const row=await c.query('SELECT '+promotionColumns+' FROM lm_listing_promotions WHERE id=$1 FOR UPDATE',[id]);const item=row.rows[0];
   if(!item){await c.query('ROLLBACK');return json({error:'Propuesta no encontrada'},404)}
   if(item.source_version!==d.expectedSourceVersion){await c.query('ROLLBACK');return json({error:'Versión de la propuesta inválida; actualiza el calendario.'},409)}
   const requiresSource=['approve','schedule','reschedule_draft','export'].includes(d.action);
   const source=requiresSource?await lockedListingSource(c,item.listing_id):null;
   if(requiresSource&&(!source?.eligible||source.version!==item.source_version||!source.snapshot)){await c.query('ROLLBACK');return json({error:source?.reason||'La ficha cambió. Crea una nueva propuesta y vuelve a revisar.'},409)}
   if(d.action==='export'){
    if(!['approved','scheduled'].includes(item.status)){await c.query('ROLLBACK');return json({error:'Aprueba la propuesta primero'},409)}
    const plan=exportPlan(source!.snapshot!,item.content,item.channel,item.promotion_kind,item.scheduled_at,item.video_brief);
    await c.query("INSERT INTO activity_log(actor,action,details) VALUES($1,'listing_promotion.exported',$2::jsonb)",[actor.username,JSON.stringify({promotionId:id,sourceVersion:item.source_version,channel:item.channel,manual:true})]);await c.query('COMMIT');return json(plan);
   }
   const valid=d.action==='approve'?item.status==='draft':d.action==='schedule'?['approved','scheduled'].includes(item.status):d.action==='reschedule_draft'?item.status==='draft':d.action==='pause'?item.status!=='paused':item.status==='paused';
   if(!valid){await c.query('ROLLBACK');return json({error:'Cambio de estado no autorizado. Aprueba antes de programar.'},409)}
   const updated=await c.query(`UPDATE lm_listing_promotions SET status=CASE $2 WHEN 'approve' THEN 'approved' WHEN 'schedule' THEN 'scheduled' WHEN 'pause' THEN 'paused' WHEN 'draft' THEN 'draft' ELSE status END,
    scheduled_at=CASE WHEN $2 IN ('schedule','reschedule_draft') THEN $3::timestamptz ELSE scheduled_at END,
    approved_by=CASE WHEN $2='approve' THEN $4 WHEN $2='draft' THEN NULL ELSE approved_by END,
    approved_at=CASE WHEN $2='approve' THEN now() WHEN $2='draft' THEN NULL ELSE approved_at END,updated_at=now() WHERE id=$1 RETURNING id,status,scheduled_at,source_version`,[id,d.action,date,actor.username]);
   await c.query("INSERT INTO activity_log(actor,action,details) VALUES($1,'listing_promotion.state_updated',$2::jsonb)",[actor.username,JSON.stringify({promotionId:id,action:d.action,sourceVersion:item.source_version,from:item.status,to:updated.rows[0].status,scheduledAt:updated.rows[0].scheduled_at})]);await c.query('COMMIT');return json(updated.rows[0]);
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 }catch{return json({error:'No se pudo actualizar la propuesta de difusión'},503)}
}
