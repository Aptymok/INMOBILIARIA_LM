import {NextRequest} from 'next/server';
import {db} from '@/lib/db';
import {json,requestActor,sameOrigin} from '@/lib/auth';
import {validUuid} from '@/lib/validation';
import {channelValid,kindValid,listingSources,lockedListingSource,parseFutureDate,promotionColumns,proposal} from '@/lib/listing-promotions';
export const runtime='nodejs';export const dynamic='force-dynamic';

export async function GET(){
 try{
  if((await requestActor()).role!=='director')return json({error:'Acceso no autorizado'},403);
  const conn=db();const [sources,items,counts]=await Promise.all([listingSources(conn),conn.query('SELECT '+promotionColumns+' FROM lm_listing_promotions ORDER BY COALESCE(scheduled_at,created_at),id'),conn.query("SELECT count(*) FILTER(WHERE status='available')::int as available FROM properties")]);
  const byId=new Map(sources.map(s=>[s.row.id,s]));
  return json({inventoryAvailable:Number(counts.rows[0]?.available||0),listings:sources.map(s=>({id:s.row.id,title:s.row.title,municipality:s.row.municipality,neighborhood:s.row.neighborhood,priceMxn:s.row.price_mxn,photoCount:s.row.photos.length,eligible:s.eligible,reason:s.reason,version:s.version})),promotions:items.rows.map(i=>{const s=byId.get(i.listing_id),fresh=Boolean(s?.eligible&&s.version===i.source_version);return {id:i.id,listingId:i.listing_id,channel:i.channel,promotionKind:i.promotion_kind,title:i.title,content:fresh?i.content:null,videoBrief:fresh?i.video_brief:null,sourceVersion:i.source_version,status:i.status,scheduledAt:i.scheduled_at,approvedAt:i.approved_at,rightsConfirmedAt:i.rights_confirmed_at,createdAt:i.created_at,updatedAt:i.updated_at,publicUrl:fresh?s?.snapshot?.publicUrl:null,photoCount:fresh?s?.snapshot?.photos.length:0,fresh,blockedReason:fresh?null:(s?.reason||'Cambió la versión de la ficha. Crea una nueva propuesta y vuelve a revisar.')}})});
 }catch{return json({error:'No se pudo cargar el calendario de inmuebles'},503)}
}

export async function POST(req:NextRequest){
 if(!sameOrigin(req))return json({error:'Origen no autorizado'},403);
 try{
  const actor=await requestActor();if(actor.role!=='director')return json({error:'Acceso no autorizado'},403);
  const d=await req.json();if(!d||!validUuid(String(d.listingId||''))||!validUuid(String(d.operationId||''))||!channelValid(d.channel)||!kindValid(d.promotionKind)||d.confirmed!==true||d.rightsConfirmed!==true||typeof d.expectedSourceVersion!=='string'||!(/^[a-f0-9]{64}$/.test(d.expectedSourceVersion)))return json({error:'Selecciona la ficha, el canal y confirma los derechos de difusión de las fotos.'},400);
  const date=d.scheduledAt==null||d.scheduledAt===''?null:parseFutureDate(d.scheduledAt);if(d.scheduledAt!=null&&d.scheduledAt!==''&&!date)return json({error:'Selecciona una fecha futura válida.'},400);
  const c=await db().connect();try{
   await c.query('BEGIN');
   const source=await lockedListingSource(c,d.listingId);
   if(!source){await c.query('ROLLBACK');return json({error:'Ficha no encontrada'},404)}
   if(!source.eligible||source.version!==d.expectedSourceVersion||!source.snapshot){await c.query('ROLLBACK');return json({error:source.reason||'La ficha cambió: actualiza y verifica de nuevo.'},409)}
   const text=proposal(source.snapshot,d.channel);
   const inserted=await c.query(`INSERT INTO lm_listing_promotions(operation_key,listing_id,channel,promotion_kind,title,content,video_brief,source_version,source_snapshot,scheduled_at,rights_confirmed_by,created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$11) ON CONFLICT(operation_key) DO NOTHING RETURNING id,status,source_version,scheduled_at`,[d.operationId,d.listingId,d.channel,d.promotionKind,text.title,text.content,text.videoBrief,source.version,JSON.stringify(source.snapshot),date,actor.username]);
   if(!inserted.rowCount){const existing=await c.query('SELECT id,status,source_version,scheduled_at FROM lm_listing_promotions WHERE operation_key=$1 AND listing_id=$2 AND channel=$3 AND promotion_kind=$4 AND created_by=$5 AND source_version=$6',[d.operationId,d.listingId,d.channel,d.promotionKind,actor.username,source.version]);if(!existing.rowCount){await c.query('ROLLBACK');return json({error:'Identificador de operación ya usado'},409)}await c.query('COMMIT');return json({...existing.rows[0],repeated:true})}
   await c.query("INSERT INTO activity_log(actor,action,details) VALUES($1,'listing_promotion.created',$2::jsonb)",[actor.username,JSON.stringify({promotionId:inserted.rows[0].id,listingId:d.listingId,channel:d.channel,promotionKind:d.promotionKind,sourceVersion:source.version,rightsConfirmed:true})]);
   await c.query('COMMIT');return json(inserted.rows[0],201);
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 }catch{return json({error:'No se pudo crear la propuesta de difusión'},503)}
}
