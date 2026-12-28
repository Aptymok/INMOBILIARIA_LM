import {NextRequest} from 'next/server';
import {db} from '@/lib/db';
import {requestActor,json,sameOrigin} from '@/lib/auth';
import {validUuid,limited} from '@/lib/validation';
import {optionalUuid,optionalDate,PlannerError} from '@/lib/planner';
export const runtime='nodejs';
const states=['planned','active','paused','complete'];
const metadata=['title','description','ownerUserId','contactId','propertyId','dueAt'] as const;
export async function PATCH(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 if(!sameOrigin(req))return json({error:'Origen no autorizado'},403);
 const {id}=await params;if(!validUuid(id))return json({error:'Proyecto inválido'},400);
 try{
  const actor=await requestActor(),d=await req.json();if(actor.role!=='director')return json({error:'No autorizado'},403);
  if(!d||typeof d!=='object'||Array.isArray(d))throw new PlannerError('Datos de proyecto inválidos');
  const edits=metadata.filter(k=>Object.hasOwn(d,k));
  if(!edits.length&&d.status===undefined)throw new PlannerError('No se indicó ningún cambio');
  if(d.status!==undefined&&!states.includes(d.status))throw new PlannerError('Estado inválido');
  if(edits.length&&(!d.expectedUpdatedAt||!optionalDate(d.expectedUpdatedAt)))throw new PlannerError('Actualiza el proyecto antes de editarlo');
  const title=d.title===undefined?undefined:limited(d.title,160),description=d.description===undefined?undefined:limited(d.description,2000);
  if(d.title!==undefined&&(!title||typeof d.title!=='string')||d.description!==undefined&&typeof d.description!=='string')throw new PlannerError('Nombre u objetivo inválido');
  const owner=d.ownerUserId===undefined?undefined:optionalUuid(d.ownerUserId),contact=d.contactId===undefined?undefined:optionalUuid(d.contactId),property=d.propertyId===undefined?undefined:optionalUuid(d.propertyId),due=d.dueAt===undefined?undefined:optionalDate(d.dueAt);
  if(d.ownerUserId!==undefined&&owner===undefined||d.contactId!==undefined&&contact===undefined||d.propertyId!==undefined&&property===undefined||d.dueAt!==undefined&&due===undefined)throw new PlannerError('Responsabilidad, vínculo o plazo inválidos');
  const c=await db().connect();try{
   await c.query('BEGIN');const p=await c.query('SELECT * FROM lm_projects WHERE id=$1 FOR UPDATE',[id]);const old=p.rows[0];if(!old)throw new PlannerError('Proyecto inexistente',404);
   if(edits.length&&new Date(old.updated_at).toISOString()!==optionalDate(d.expectedUpdatedAt))throw new PlannerError('El proyecto cambió; actualiza antes de guardar',409);
   if(d.status==='complete'&&(await c.query("SELECT id FROM lm_project_tasks WHERE project_id=$1 AND status<>'done' LIMIT 1",[id])).rowCount)throw new PlannerError('Todavía hay tareas pendientes',409);
   if(owner&&!(await c.query('SELECT id FROM lm_users WHERE id=$1 AND active FOR SHARE',[owner])).rowCount)throw new PlannerError('Responsable no disponible',404);
   if(contact&&!(await c.query('SELECT id FROM contacts WHERE id=$1 FOR SHARE',[contact])).rowCount)throw new PlannerError('Contacto no encontrado',404);
   if(property&&!(await c.query('SELECT id FROM properties WHERE id=$1 FOR SHARE',[property])).rowCount)throw new PlannerError('Inmueble no encontrado',404);
   const next={title:title??old.title,description:description??old.description,status:d.status??old.status,owner_user_id:owner===undefined?old.owner_user_id:owner,contact_id:contact===undefined?old.contact_id:contact,property_id:property===undefined?old.property_id:property,due_at:due===undefined?old.due_at:due};
   const {rows}=await c.query('UPDATE lm_projects SET title=$2,description=$3,status=$4,owner_user_id=$5,contact_id=$6,property_id=$7,due_at=$8,updated_at=GREATEST(clock_timestamp(),updated_at+interval \'1 millisecond\') WHERE id=$1 RETURNING *',[id,next.title,next.description,next.status,next.owner_user_id,next.contact_id,next.property_id,next.due_at]);
   if(edits.length)await c.query("INSERT INTO activity_log(contact_id,actor,action,details) VALUES($1,$2,'project.metadata_updated',$3::jsonb)",[next.contact_id,actor.username,JSON.stringify({projectId:id,fields:edits,priorOwner:old.owner_user_id,owner:next.owner_user_id,priorContact:old.contact_id,contact:next.contact_id,priorProperty:old.property_id,property:next.property_id,priorDue:old.due_at,due:next.due_at})]);
   if(d.status!==undefined&&d.status!==old.status)await c.query("INSERT INTO activity_log(contact_id,actor,action,details) VALUES($1,$2,'project.status_changed',$3::jsonb)",[next.contact_id,actor.username,JSON.stringify({projectId:id,from:old.status,to:d.status})]);
   await c.query('COMMIT');return json(rows[0]);
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 }catch(e){return json({error:e instanceof PlannerError?e.message:'No se pudo cambiar proyecto'},e instanceof PlannerError?e.status:503)}
}
