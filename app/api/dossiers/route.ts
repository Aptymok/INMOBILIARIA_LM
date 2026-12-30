import {NextRequest} from "next/server";
import {json} from "@/lib/auth";
import {db} from "@/lib/db";
import {limited,validUuid} from "@/lib/validation";
import {DocumentBoundaryError,requireDirector,routeFailure} from "@/lib/documents";
import {dossierChecklist,dossierOperations,financingRoutes,DOSSIER_TEMPLATE_VERSION,type DossierOperation,type FinancingRoute} from "@/lib/dossiers";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 try{
  await requireDirector(req);
  const contactId=req.nextUrl.searchParams.get("contactId")||"";
  if(!validUuid(contactId))throw new DocumentBoundaryError(400,"Contacto inválido");
  const r=await db().query("SELECT d.*,p.title AS property_title,(SELECT count(*)::int FROM lm_dossier_items i WHERE i.dossier_id=d.id) AS item_count,(SELECT count(*)::int FROM lm_dossier_items i WHERE i.dossier_id=d.id AND i.status IN ('confirmed','not_applicable')) AS reviewed_count,(SELECT count(*)::int FROM lm_dossier_items i WHERE i.dossier_id=d.id AND i.status IN ('pending','in_review') AND i.due_at<now()) AS overdue_count FROM lm_dossiers d LEFT JOIN properties p ON p.id=d.property_id WHERE d.contact_id=$1 ORDER BY d.updated_at DESC LIMIT 100",[contactId]);
  return json(r.rows);
 }catch(e){return routeFailure(e,"No se pudieron recuperar trámites");}
}
export async function POST(req:NextRequest){
 try{
  const actor=await requireDirector(req,true);
  const b=await req.json().catch(()=>null),contactId=String(b?.contactId||""),propertyId=b?.propertyId?String(b.propertyId):null;
  const title=limited(b?.title,180),kind=b?.operationKind as DossierOperation,financing=b?.financingRoute as FinancingRoute;
  if(!validUuid(contactId)||propertyId&&!validUuid(propertyId)||!title||!dossierOperations.includes(kind)||!financingRoutes.includes(financing))throw new DocumentBoundaryError(400,"Campos de trámite inválidos");
  const c=await db().connect();try{
   await c.query("BEGIN");
   if(!(await c.query("SELECT id FROM contacts WHERE id=$1 FOR UPDATE",[contactId])).rowCount)throw new DocumentBoundaryError(404,"Contacto no encontrado");
   if(propertyId&&!(await c.query("SELECT id FROM properties WHERE id=$1",[propertyId])).rowCount)throw new DocumentBoundaryError(404,"Inmueble no encontrado");
   const d=(await c.query("INSERT INTO lm_dossiers(contact_id,property_id,title,operation_kind,financing_route,template_version,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",[contactId,propertyId,title,kind,financing,DOSSIER_TEMPLATE_VERSION,actor.username])).rows[0];
   const items=[];
   for(const [position,item] of dossierChecklist(kind,financing).entries()){
    items.push((await c.query("INSERT INTO lm_dossier_items(dossier_id,item_key,position,stage,label,guidance,source_ref,source_url) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",[d.id,item.key,position,item.stage,item.label,item.guidance,item.sourceRef,item.sourceUrl])).rows[0]);
   }
   await c.query("INSERT INTO lm_dossier_revisions(dossier_id,revision,event_type,actor,snapshot) VALUES($1,1,'created',$2,$3::jsonb)",[d.id,actor.username,JSON.stringify({dossier:d,items})]);
   await c.query("INSERT INTO activity_log(contact_id,actor,action,details) VALUES($1,$2,'dossier.created',$3::jsonb)",[contactId,actor.username,JSON.stringify({dossierId:d.id,operationKind:kind,financingRoute:financing,templateVersion:DOSSIER_TEMPLATE_VERSION})]);
   await c.query("COMMIT");return json({...d,items},201);
  }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
 }catch(e){return routeFailure(e,"No se pudo crear el trámite");}
}
