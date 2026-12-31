import {createHmac,createHash,timingSafeEqual} from 'node:crypto';
import {db} from './db';import {legalProfile} from './intake';import {validUuid} from './validation';import {isOptOutText,suggestReply} from './message-templates';import {publicOrigin} from './public-catalogue';
export type PageKind='message'|'comment';
const digest=(s:string|Buffer)=>createHash('sha256').update(s).digest('hex');
const digits=(v:unknown):v is string=>typeof v==='string'&&/^\d{5,30}$/.test(v);
const cleanId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_.:$=+\/-]{1,200}$/.test(v);
function settings(){return {page:process.env.LM_FACEBOOK_PAGE_ID||'',token:process.env.LM_FACEBOOK_PAGE_TOKEN||'',secret:process.env.LM_FACEBOOK_APP_SECRET||'',verify:process.env.LM_FACEBOOK_VERIFY_TOKEN||''}}
export function configuredFacebookPage(){const page=settings().page;return digits(page)?page:null}
export function facebookStatus(){const s=settings(),configured=digits(s.page)&&!!s.token&&s.secret.length>=16&&s.verify.length>=24,privacy=legalProfile().approved;return {configured,requiresPrivacy:!privacy,messengerEnabled:configured&&privacy&&process.env.LM_FACEBOOK_MESSENGER_ENABLED==='1',commentsEnabled:configured&&privacy&&process.env.LM_FACEBOOK_COMMENTS_ENABLED==='1',mcpEnabled:process.env.LM_FACEBOOK_MCP_ENABLED==='1',sendEnabled:false,providerVerified:false}}
function equal(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
export function pageChallenge(mode:string|null,token:string|null,challenge:string|null){const s=settings();return facebookStatus().configured&&mode==='subscribe'&&token!==null&&equal(token,s.verify)&&challenge!==null&&/^\d{1,40}$/.test(challenge)?challenge:null}
export function pageSignature(raw:Buffer,sig:string|null){const s=settings();return s.secret.length>=16&&sig!==null&&/^sha256=[a-f0-9]{64}$/.test(sig)&&equal(sig,'sha256='+createHmac('sha256',s.secret).update(raw).digest('hex'))}
const kindEnabled=(kind:PageKind)=>kind==='message'?facebookStatus().messengerEnabled:facebookStatus().commentsEnabled;
function date(v:unknown,scale=1){if(typeof v!=='number'&&typeof v!=='string')return null;const n=Number(v)*scale;return Number.isFinite(n)&&n>0&&n<=Date.now()+300000?new Date(n).toISOString():null}
function body(v:unknown){if(typeof v!=='string')return null;const s=v.trim();return s&&s.length<=4096?s:null}
export async function acceptPageWebhook(raw:Buffer){
 const status=facebookStatus(),s=settings(),d=JSON.parse(raw.toString('utf8'));if(d?.object!=='page'||!Array.isArray(d.entry))return 0;const hash=digest(raw);let count=0;
 const c=await db().connect();try{await c.query('BEGIN');
 for(const e of d.entry){if(e?.id!==s.page)continue;
  if(status.messengerEnabled&&Array.isArray(e.messaging))for(const event of e.messaging){
   const m=event?.message,from=event?.sender?.id,to=event?.recipient?.id,at=date(event?.timestamp),id=m?.mid;
   if(to!==s.page||!digits(from)||from===s.page||!at||!cleanId(id)||m?.is_echo===true)continue;
   const deleted=m?.is_deleted===true,txt=deleted?null:body(m?.text);if(!deleted&&!txt)continue;
   const ref=digest(s.page+':'+from);
   const q=await c.query("INSERT INTO lm_facebook_inbox(page_id,kind,provider_id,thread_ref,body,event_at,removed_at,source_sha256) VALUES($1,'message',$2,$3,$4,$5,CASE WHEN $6 THEN $5::timestamptz ELSE NULL END,$7) ON CONFLICT(page_id,kind,provider_id) DO UPDATE SET body=NULL,removed_at=EXCLUDED.event_at,event_at=GREATEST(lm_facebook_inbox.event_at,EXCLUDED.event_at),source_sha256=EXCLUDED.source_sha256,revision=lm_facebook_inbox.revision+1 WHERE EXCLUDED.removed_at IS NOT NULL AND lm_facebook_inbox.removed_at IS NULL RETURNING id",[s.page,id,ref,txt,at,deleted,hash]);count+=q.rowCount||0;
  }
  if(status.commentsEnabled&&Array.isArray(e.changes))for(const change of e.changes){
   const v=change?.value;if(change?.field!=='feed'||v?.item!=='comment'||!['add','edited','remove'].includes(v?.verb))continue;
   const pid=v.post_id,id=v.comment_id,from=v.from?.id,deleted=v.verb==='remove',edited=v.verb==='edited',at=date(e.time,1000)||date(e.time)||date(v.created_time,1000);
   if(!cleanId(id)||from===s.page)continue;
   const owned=cleanId(pid)&&pid.startsWith(s.page+'_');
   // Serialize by exact Page/comment ID; malformed edits cannot be ignored
   // while leaving an older draft reviewable. A conflicting event cannot revive
   // a provider tombstone or a source requiring native revalidation.
   await c.query("SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))",['lm-facebook-comment:'+s.page,id]);
   const prior=(await c.query("SELECT id,post_id,body,event_at,removed_at,revalidation_required FROM lm_facebook_inbox WHERE page_id=$1 AND kind='comment' AND provider_id=$2 FOR UPDATE",[s.page,id])).rows[0];
   if(!owned&&!prior)continue; // never admit unrelated posts
   const txt=deleted?null:body(v.message),ref=digits(from)?digest(s.page+':'+from):null;
   if(prior){
    if(prior.removed_at)continue;
    if(deleted){const q=await c.query("UPDATE lm_facebook_inbox SET body=NULL,removed_at=now(),source_sha256=$2,revision=revision+1 WHERE id=$1 RETURNING id",[prior.id,hash]);count+=q.rowCount||0;continue}
    if(prior.revalidation_required)continue;
    if(!edited){continue} // add replay never replaces a source
    const sameBody=txt!==null&&txt===prior.body;
    const ordered=!!at&&new Date(at).getTime()>new Date(prior.event_at).getTime();
    const exactPost=owned&&pid===prior.post_id;
    if(exactPost&&at&&sameBody){if(ordered)await c.query("UPDATE lm_facebook_inbox SET event_at=$2 WHERE id=$1",[prior.id,at]);continue} // equivalent content, advance high-watermark only
    if(!exactPost||!at||!txt||!ordered){
      const q=await c.query("UPDATE lm_facebook_inbox SET body=NULL,revalidation_required=true,source_sha256=$2,revision=revision+1 WHERE id=$1 RETURNING id",[prior.id,hash]);count+=q.rowCount||0;continue;
    }
    const q=await c.query("UPDATE lm_facebook_inbox SET body=$2,event_at=$3,source_sha256=$4,revision=revision+1 WHERE id=$1 RETURNING id",[prior.id,txt,at,hash]);count+=q.rowCount||0;continue
   }
   // A first, relevant but unreadable edit creates a hidden source, so later
   // replay of an old add cannot expose stale text.
   const quarantine=!deleted&&(!txt||!at||edited);
   const q=await c.query("INSERT INTO lm_facebook_inbox(page_id,kind,provider_id,thread_ref,post_id,body,event_at,removed_at,source_sha256,revalidation_required) VALUES($1,'comment',$2,$3,$4,$5,COALESCE($6::timestamptz,now()),CASE WHEN $7 THEN now() ELSE NULL END,$8,$9) RETURNING id",[s.page,id,ref,pid,quarantine?null:txt,at,deleted,hash,quarantine]);count+=q.rowCount||0;
  }
 }await c.query('COMMIT');return count;
 }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}
export async function listPageInbox(kind:PageKind,limit=50){
 if(!kindEnabled(kind))throw Error('Recepción de este canal no habilitada');
 const {rows}=await db().query("SELECT i.id,i.kind,i.body,i.event_at,i.revision,i.created_at,COALESCE((SELECT jsonb_agg(jsonb_build_object('id',d.id,'body',d.body,'source_revision',d.source_revision,'reviewed_at',d.reviewed_at,'created_at',d.created_at) ORDER BY d.created_at DESC) FROM (SELECT * FROM lm_facebook_reply_drafts dd WHERE dd.inbound_id=i.id AND dd.source_revision=i.revision ORDER BY dd.created_at DESC LIMIT 5) d),'[]'::jsonb) AS drafts FROM lm_facebook_inbox i WHERE i.page_id=$1 AND i.kind=$2 AND i.removed_at IS NULL AND NOT i.revalidation_required ORDER BY i.event_at DESC,i.id DESC LIMIT $3",[settings().page,kind,Math.max(1,Math.min(50,limit))]);return rows
}
export async function savePageDraft(kind:PageKind,raw:unknown,actor:string){
 if(!kindEnabled(kind))throw Error('Recepción de este canal no habilitada');
 const d=raw as {inboundId:string;operationId:string;expectedRevision:number;body?:string;confirmed:boolean};if(!d||!validUuid(d.inboundId||'')||!validUuid(d.operationId||'')||d.confirmed!==true||!Number.isSafeInteger(d.expectedRevision)||d.expectedRevision<1)throw Error('Confirma la fuente y la propuesta privada.');
 const c=await db().connect();try{await c.query('BEGIN');
 const q=await c.query("SELECT * FROM lm_facebook_inbox WHERE id=$1 AND kind=$2 AND page_id=$3 FOR SHARE",[d.inboundId,kind,settings().page]);const r=q.rows[0];
 if(!r||r.removed_at||r.revalidation_required||r.revision!==d.expectedRevision||isOptOutText(r.body))throw Error('La fuente no está vigente o requiere revisión de baja.');
 const live=await c.query('SELECT count(*)::int n FROM lm_live_listings');const suggestion=suggestReply(r.body,live.rows[0].n,publicOrigin());let txt=d.body===undefined?suggestion.body:body(d.body);if(!txt)throw Error('Respuesta no válida.');
 if(kind==='comment'&&d.body===undefined)txt='Gracias por escribirnos. Luis puede revisar tu consulta y confirmar la información. Si lo deseas, inicia una conversación privada desde esta página; no publiques datos personales aquí.';
 const inserted=await c.query("INSERT INTO lm_facebook_reply_drafts(operation_id,inbound_id,source_revision,body,created_by) VALUES($1,$2,$3,$4,$5) ON CONFLICT(operation_id) DO NOTHING RETURNING id,body,source_revision,reviewed_at",[d.operationId,d.inboundId,d.expectedRevision,txt,actor]);
 let item=inserted.rows[0];if(!item){const prior=(await c.query("SELECT id,inbound_id,body,source_revision,reviewed_at FROM lm_facebook_reply_drafts WHERE operation_id=$1",[d.operationId])).rows[0];if(!prior||prior.inbound_id!==d.inboundId||prior.body!==txt||prior.source_revision!==d.expectedRevision)throw Error('Identificador reutilizado');item={id:prior.id,body:prior.body,source_revision:prior.source_revision,reviewed_at:prior.reviewed_at}}
 await c.query('COMMIT');return {...item,sent:false,status:'private_draft_only'};
 }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}
export async function reviewPageDraft(kind:PageKind,id:string,actor:string,confirmed:boolean){
 if(!kindEnabled(kind)||!validUuid(id)||confirmed!==true)throw Error('Revisión no autorizada.');
 const c=await db().connect();try{await c.query('BEGIN');const q=await c.query("SELECT d.id,d.body,d.source_revision,i.revision,i.removed_at,i.revalidation_required,i.body AS inbound_body FROM lm_facebook_reply_drafts d JOIN lm_facebook_inbox i ON i.id=d.inbound_id WHERE d.id=$1 AND i.kind=$2 AND i.page_id=$3 FOR UPDATE OF d FOR SHARE OF i",[id,kind,settings().page]);const r=q.rows[0];if(!r||r.removed_at||r.revalidation_required||r.revision!==r.source_revision||isOptOutText(r.inbound_body))throw Error('La fuente cambió o requiere revisión, crea otra propuesta.');
 const updated=await c.query('UPDATE lm_facebook_reply_drafts SET reviewed_by=$2,reviewed_at=now() WHERE id=$1 AND reviewed_at IS NULL RETURNING id,reviewed_at',[id,actor]);if(!updated.rowCount)throw Error('Borrador ya revisado.');
 await c.query('COMMIT');return {...updated.rows[0],sent:false,status:'reviewed_not_sent'};
 }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}
