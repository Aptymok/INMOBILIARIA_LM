import {actorName} from "@/lib/auth";
import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function sameOrigin(req:NextRequest){try{const raw=req.headers.get("origin");if(!raw)return false;const u=new URL(raw),host=(req.headers.get("x-forwarded-host")||req.headers.get("host")||"").split(",")[0].trim(),proto=(req.headers.get("x-forwarded-proto")||req.nextUrl.protocol).split(",")[0].trim().replace(/:$/,"");return u.host.toLowerCase()===host.toLowerCase()&&u.protocol===proto+":"}catch{return false}}
const json=(d:unknown,status=200)=>NextResponse.json(d,{status,headers:{"Cache-Control":"no-store"}});
export async function PATCH(req:NextRequest,ctx:{params:Promise<{id:string}>}){
 if(!sameOrigin(req))return json({error:"Origen no autorizado"},403);
 const {id}=await ctx.params;if(!uuid.test(id))return json({error:"Campaña inválida"},400);
 try{
  const d=await req.json();if(!d||typeof d!=="object"||d.confirmed!==true)return json({error:"Confirma el cambio de estado."},400);
  const status=d.status;if(!["draft","approved","scheduled","paused"].includes(status))return json({error:"Solo se permiten borrador, aprobado, programado o pausado. La publicación se confirma externamente."},400);
  const date=status==="scheduled"&&typeof d.scheduledAt==="string"?new Date(d.scheduledAt):null;
  if(status==="scheduled"&&(!date||!Number.isFinite(date.getTime())))return json({error:"Para programar hace falta una fecha válida."},400);
  const c=await db().connect();try{
   await c.query("BEGIN");
   const q=await c.query("UPDATE marketing_campaigns SET status=$2,scheduled_at=CASE WHEN $2='scheduled' THEN $3 ELSE scheduled_at END,updated_at=now() WHERE id=$1 RETURNING id,title,status,scheduled_at,assigned_to",[id,status,date?.toISOString()||null]);
   if(!q.rows.length){await c.query("ROLLBACK");return json({error:"Campaña no encontrada"},404)}
   await c.query("INSERT INTO activity_log(actor,action,details) VALUES($1,'campaign.status_updated',$2::jsonb)",[await actorName(),JSON.stringify({campaignId:id,status})]);
   await c.query("COMMIT");return json(q.rows[0]);
  }catch(e){await c.query("ROLLBACK");throw e}finally{c.release()}
 }catch{return json({error:"No se pudo actualizar la campaña"},503)}
}
