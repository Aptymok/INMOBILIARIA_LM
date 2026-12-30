import {NextRequest} from "next/server";
import {randomUUID} from "node:crypto";
import type {PoolClient} from "pg";
import {json} from "@/lib/auth";
import {db} from "@/lib/db";
import {limited,validUuid} from "@/lib/validation";
import {DocumentBoundaryError,requireDirector,routeFailure} from "@/lib/documents";
export const runtime="nodejs";export const dynamic="force-dynamic";
type Params={params:Promise<{id:string}>};
const statuses=["pending","in_review","confirmed","not_applicable"];
async function snapshot(c:PoolClient,id:string){
 const d=(await c.query("SELECT * FROM lm_dossiers WHERE id=$1",[id])).rows[0];
 const items=(await c.query("SELECT i.*,d.filename AS evidence_filename,d.sha256 AS evidence_sha256 FROM lm_dossier_items i LEFT JOIN documents d ON d.id=i.evidence_document_id WHERE i.dossier_id=$1 ORDER BY i.position,i.id",[id])).rows;
 return {...d,items};
}
export async function GET(req:NextRequest,{params}:Params){
 try{
  await requireDirector(req);const {id}=await params;if(!validUuid(id))throw new DocumentBoundaryError(400,"Trámite inválido");
  const c=await db().connect();try{const d=await snapshot(c,id);if(!d.id)throw new DocumentBoundaryError(404,"Trámite no encontrado");const revisions=(await c.query("SELECT revision,event_type,actor,created_at FROM lm_dossier_revisions WHERE dossier_id=$1 ORDER BY revision DESC LIMIT 200",[id])).rows;return json({...d,revisions});}finally{c.release();}
 }catch(e){return routeFailure(e,"No se pudo recuperar el trámite");}
}
export async function PATCH(req:NextRequest,{params}:Params){
 try{
  const actor=await requireDirector(req,true),{id}=await params;
  const b=await req.json().catch(()=>null),action=b?.action,revision=b?.revision;
  if(!validUuid(id)||!Number.isInteger(revision)||revision<1||!["update_item","schedule_item","add_item","close","reopen"].includes(action))throw new DocumentBoundaryError(400,"Operación o revisión inválida");
  const c=await db().connect();try{
   await c.query("BEGIN");
   const d=(await c.query("SELECT * FROM lm_dossiers WHERE id=$1 FOR UPDATE",[id])).rows[0];
   if(!d)throw new DocumentBoundaryError(404,"Trámite no encontrado");
   if(d.revision!==revision)throw new DocumentBoundaryError(409,"El trámite cambió; vuelve a cargarlo antes de guardar");
   if(d.status==="closed"&&action!=="reopen")throw new DocumentBoundaryError(409,"El trámite está cerrado; reábrelo de forma explícita");
   let reason:string|null=null,itemId:string|null=null;
   if(action==="update_item"){
    itemId=String(b?.itemId||"");const status=String(b?.status||""),docId=b?.documentId?String(b.documentId):null;
    const evidence=limited(b?.evidenceRef,1000),note=limited(b?.reviewNote,1000);
    if(!validUuid(itemId)||!statuses.includes(status)||docId&&!validUuid(docId))throw new DocumentBoundaryError(400,"Elemento inválido");
    if(docId&&!(await c.query("SELECT id FROM documents WHERE id=$1 AND contact_id=$2",[docId,d.contact_id])).rowCount)throw new DocumentBoundaryError(404,"Documento no pertenece al expediente");
    const reviewed=status==="confirmed"||status==="not_applicable";
    if(reviewed&&(b?.confirmed!==true||!note||status==="confirmed"&&!docId&&!evidence))throw new DocumentBoundaryError(400,"Confirmación requiere revisión humana, motivo y evidencia (o motivo de no aplicación)");
    const q=await c.query("UPDATE lm_dossier_items SET status=$3,evidence_document_id=$4,evidence_ref=$5,review_note=$6,reviewed_by=$7,reviewed_at=$8,updated_at=now() WHERE id=$1 AND dossier_id=$2 RETURNING id",[itemId,id,status,docId,evidence||null,note||null,reviewed?actor.username:null,reviewed?new Date():null]);
    if(!q.rowCount)throw new DocumentBoundaryError(404,"Elemento no encontrado");
   }else if(action==="schedule_item"){
    itemId=String(b?.itemId||"");const responsible=String(b?.responsibleParty||"");
    const due=b?.dueAt===null?null:typeof b?.dueAt==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(b.dueAt)?new Date(b.dueAt):undefined;
    if(!validUuid(itemId)||!["agency","client","third_party","unassigned"].includes(responsible)||due===undefined||due!==null&&(!Number.isFinite(due.getTime())||due.toISOString()!==b.dueAt))throw new DocumentBoundaryError(400,"Responsable o fecha inválidos");
    const q=await c.query("UPDATE lm_dossier_items SET responsible_party=$3,due_at=$4,updated_at=now() WHERE id=$1 AND dossier_id=$2 RETURNING id",[itemId,id,responsible,due]);
    if(!q.rowCount)throw new DocumentBoundaryError(404,"Elemento no encontrado");
   }else if(action==="add_item"){
    const label=limited(b?.label,160),guidance=limited(b?.guidance,500),source=limited(b?.sourceRef,500);
    if(!label||!guidance||!source)throw new DocumentBoundaryError(400,"Indica título, revisión concreta y fuente responsable");
    itemId=(await c.query("INSERT INTO lm_dossier_items(dossier_id,item_key,position,stage,label,guidance,source_ref) VALUES($1,$2,(SELECT coalesce(max(position)+1,0) FROM lm_dossier_items WHERE dossier_id=$1),'Adicional',$3,$4,$5) RETURNING id",[id,"custom-"+randomUUID(),label,guidance,source])).rows[0].id;
   }else{
    reason=limited(b?.reason,1000);
    if(!reason||b?.confirmed!==true)throw new DocumentBoundaryError(400,"Confirma la acción y registra el motivo");
    if(action==="close"){
     const counts=(await c.query("SELECT count(*)::int total,count(*) FILTER (WHERE status NOT IN ('confirmed','not_applicable'))::int pending,count(*) FILTER (WHERE status='confirmed')::int confirmed FROM lm_dossier_items WHERE dossier_id=$1",[id])).rows[0];
     if(!counts.total||counts.pending||!counts.confirmed)throw new DocumentBoundaryError(409,"No se permite cerrar: hay comprobaciones pendientes o ninguna evidencia confirmada");
    }else if(d.status!=="closed")throw new DocumentBoundaryError(409,"El trámite ya está abierto");
    await c.query("UPDATE lm_dossiers SET status=$2 WHERE id=$1",[id,action==="close"?"closed":"open"]);
   }
   await c.query("UPDATE lm_dossiers SET revision=revision+1,updated_at=now() WHERE id=$1",[id]);
   const next=await snapshot(c,id);
   await c.query("INSERT INTO lm_dossier_revisions(dossier_id,revision,event_type,actor,snapshot) VALUES($1,$2,$3,$4,$5::jsonb)",[id,next.revision,action,actor.username,JSON.stringify({dossier:next,reason,itemId})]);
   await c.query("INSERT INTO activity_log(contact_id,actor,action,details) VALUES($1,$2,$3,$4::jsonb)",[d.contact_id,actor.username,"dossier."+action,JSON.stringify({dossierId:id,revision:next.revision,itemId})]);
   await c.query("COMMIT");return json(next);
  }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
 }catch(e){return routeFailure(e,"No se pudo modificar el trámite");}
}
