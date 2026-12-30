import {createHash} from 'node:crypto';
import type {Pool,PoolClient} from 'pg';
import {publicOrigin} from './public-catalogue';

export const channels=['instagram','facebook','linkedin','tiktok'] as const;
export type PromotionChannel=typeof channels[number];
export const promotionKinds=['organic','paid_candidate'] as const;
export type PromotionKind=typeof promotionKinds[number];
type Photo={id:string;caption:string;edited:boolean;sha256:string};
export type ListingRow={revision:number;id:string;property_id:string;title:string;description:string;area_m2:string|null;bedrooms:number|null;bathrooms:number|null;price_mxn:string;municipality:string;neighborhood:string|null;category:string;operation:string;status:string;published_at:Date|string|null;published_by:string|null;property_status:string;property_price:string;property_operation:string;property_category:string;property_municipality:string;property_neighborhood:string|null;property_updated_at:Date|string;photos:Photo[]};
export type ListingSnapshot={listingRevision:number;listingId:string;propertyId:string;title:string;description:string;areaM2:string|null;bedrooms:number|null;bathrooms:number|null;priceMxn:string;municipality:string;neighborhood:string|null;category:string;operation:string;publishedAt:string;propertyUpdatedAt:string;photos:Photo[];publicUrl:string};
export type ListingSource={row:ListingRow;eligible:boolean;reason:string|null;snapshot:ListingSnapshot|null;version:string|null};

const listingSql=`SELECT l.revision,l.id,l.property_id,l.title,l.description,l.area_m2,l.bedrooms,l.bathrooms,l.price_mxn,l.municipality,l.neighborhood,l.category,l.operation,l.status,l.published_at,l.published_by,
 p.status AS property_status,p.price_mxn AS property_price,p.operation AS property_operation,p.category AS property_category,p.municipality AS property_municipality,p.neighborhood AS property_neighborhood,p.updated_at AS property_updated_at,
 (SELECT COALESCE(jsonb_agg(jsonb_build_object('id',f.id,'caption',f.caption,'edited',f.edited,'sha256',f.sha256) ORDER BY f.created_at,f.id),'[]'::jsonb) FROM lm_listing_photos f WHERE f.listing_id=l.id AND f.retired_at IS NULL) AS photos
 FROM lm_public_listings l JOIN properties p ON p.id=l.property_id`;

export function evaluateListing(row:ListingRow):ListingSource{
 let reason:string|null=null;
 const origin=publicOrigin();
 if(row.status!=='published'||!row.published_at||!row.published_by)reason='Ficha no publicada o sin aprobación registrada.';
 else if(row.property_status!=='available')reason='Inmueble no disponible.';
 else if(Number(row.price_mxn)!==Number(row.property_price)||row.operation!==row.property_operation||row.category!==row.property_category||row.municipality!==row.property_municipality||row.neighborhood!==row.property_neighborhood)reason='La ficha ya no coincide con el inventario; revísala y vuelve a publicar.';
 else if(!Number.isFinite(Number(row.price_mxn))||Number(row.price_mxn)<=0)reason='Precio positivo sin verificar.';
 else if(!row.photos?.length||row.photos.some(f=>!f.id||!f.caption||!(/^[a-f0-9]{64}$/.test(f.sha256))))reason='Requiere fotos autorizadas con evidencia de integridad.';
 else if(!origin)reason='Configura el dominio público antes de proponer una difusión.';
 if(reason)return {row,eligible:false,reason,snapshot:null,version:null};
 const snapshot:ListingSnapshot={listingRevision:row.revision,listingId:row.id,propertyId:row.property_id,title:row.title,description:row.description,areaM2:row.area_m2,bedrooms:row.bedrooms,bathrooms:row.bathrooms,priceMxn:row.price_mxn,municipality:row.municipality,neighborhood:row.neighborhood,category:row.category,operation:row.operation,publishedAt:new Date(row.published_at!).toISOString(),propertyUpdatedAt:new Date(row.property_updated_at).toISOString(),photos:row.photos.map(p=>({id:p.id,caption:p.caption,edited:p.edited,sha256:p.sha256})),publicUrl:origin+'/propiedad/'+row.id};
 const version=createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
 return {row,eligible:true,reason:null,snapshot,version};
}
export async function listingSources(conn:Pool|PoolClient){
 const q=await conn.query<ListingRow>(listingSql+' ORDER BY l.created_at DESC');return q.rows.map(evaluateListing);
}
// Lock the same listing and inventory rows as the existing publication API.
// Photo inserts also lock their listing; a concurrent close/republish cannot
// sneak past an approval/export once the transaction has revalidated.
export async function lockedListingSource(conn:PoolClient,id:string){
 const q=await conn.query<ListingRow>(listingSql+' WHERE l.id=$1 FOR UPDATE OF l,p',[id]);
 if(!q.rows[0])return null;
 // The lock may have waited on an upload or inventory update. Refresh the
 // full snapshot under the acquired locks rather than reusing a stale subquery.
 const fresh=await conn.query<ListingRow>(listingSql+' WHERE l.id=$1',[id]);
 return fresh.rows[0]?evaluateListing(fresh.rows[0]):null;
}
export function channelValid(v:unknown):v is PromotionChannel{return typeof v==='string'&&(channels as readonly string[]).includes(v)}
export function kindValid(v:unknown):v is PromotionKind{return typeof v==='string'&&(promotionKinds as readonly string[]).includes(v)}
export function parseFutureDate(v:unknown):string|null{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v))return null;
 const n=new Date(v);if(!Number.isFinite(n.getTime())||n.toISOString()!==v||n.getTime()<=Date.now())return null;return n.toISOString();
}
const categoryLabels:Record<string,string>={house:'Casa',apartment:'Departamento',land:'Terreno',commercial:'Inmueble comercial',other:'Inmueble'};
export function proposal(s:ListingSnapshot,channel:PromotionChannel){
 const cat=categoryLabels[s.category]||'Inmueble',verb=s.operation==='sale'?'venta':'renta',place=[s.neighborhood,s.municipality].filter(Boolean).join(', '),price=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',currencyDisplay:'code',maximumFractionDigits:2,minimumFractionDigits:0}).format(Number(s.priceMxn));
 const attrs=[s.areaM2&&Number(s.areaM2)>0?`${Number(s.areaM2).toLocaleString('es-MX')} m²`:null,s.bedrooms!==null&&s.bedrooms>0?`${s.bedrooms} recámara(s)`:null,s.bathrooms!==null&&s.bathrooms>0?`${s.bathrooms} baño(s)`:null].filter(Boolean).join(' · ');
 const heading=`${cat} en ${verb} · ${place}`;
 const facts=[`Precio registrado: ${price}`,attrs].filter(Boolean).join('\n');
 const disclose=s.photos.some(p=>p.edited)?'\nNota: la ficha contiene fotografías editadas. Consulta sus indicaciones.':'';
 const caution='Consulta disponibilidad y condiciones en la ficha.';
 const text=channel==='tiktok'?`${heading}\n${facts}\nConsulta la ficha con Luis Murillo para confirmar condiciones y disponibilidad.${disclose}\n${s.publicUrl}`:channel==='instagram'?`${heading}\n\n${facts}\n${caution}${disclose}\n\nFicha: ${s.publicUrl}`:channel==='facebook'?`¿Buscas ${cat.toLowerCase()} en ${verb}?\n${heading}\n${facts}\nConoce la ficha y solicita información con Luis Murillo.${disclose}\n${s.publicUrl}\n${caution}`:`Inventario inmobiliario · ${heading}\n${facts}\nInformación de la ficha publicada por Luis Murillo.${disclose}\n${s.publicUrl}\n${caution}`;
 const videoBrief=channel==='tiktok'?[
  'Propuesta de montaje vertical 9:16 · 15–20 segundos · sin video generado.',
  `0–3 s: abre con una fotografía autorizada de la ficha (referencia 1 de ${s.photos.length}); rótulo: ${heading}.`,
  `3–11 s: usa únicamente las fotografías de la ficha, sin simular recorridos o espacios no documentados. Rótulos: ${facts.replace(/\n/g,' · ')}.`,
  '11–20 s: cierre con contacto Luis Murillo y llamada a consultar la ficha; conserva la indicación de fotos editadas donde corresponda.',
  'Revisión humana: produce el video vertical a partir de esas fuentes y comprueba derechos de cualquier audio o material adicional. No se incluye archivo de video, música, voz ni publicación realizada.'
 ].join('\n'):null;
 return {title:`${heading} · ${channel}`,content:text,videoBrief};
}
export const promotionColumns='id,operation_key,listing_id,channel,promotion_kind,title,content,video_brief,source_version,source_snapshot,status,scheduled_at,approved_by,approved_at,rights_confirmed_by,rights_confirmed_at,created_by,created_at,updated_at';
export function exportPlan(snapshot:ListingSnapshot,content:string,channel:string,kind:string,scheduledAt:Date|string|null,videoBrief:string|null=null){
 const origin=new URL(snapshot.publicUrl).origin;
 return {title:snapshot.title,channel,promotionKind:kind,scheduledAt,content,videoBrief,mediaFormat:channel==='tiktok'?'video_concept_only':'photo_plan',publicUrl:snapshot.publicUrl,media:snapshot.photos.map(f=>({url:origin+'/api/public/listings/'+snapshot.listingId+'/photos/'+f.id,jpegUrl:origin+'/api/public/listings/'+snapshot.listingId+'/photos/'+f.id+'?format=jpeg',caption:f.caption,edited:f.edited,sha256:f.sha256})),note:'Exportación manual: verifica disponibilidad otra vez justo antes de usar la pieza. No se transfirió contenido a redes, no se programó externamente y no se contrató publicidad.'};
}
