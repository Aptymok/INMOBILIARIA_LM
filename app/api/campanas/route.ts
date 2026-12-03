import {NextResponse} from "next/server";
import {db} from "@/lib/db";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(){
 try{const q=await db().query("SELECT id,title,channel,objective,content,status,scheduled_at,assigned_to,sources,created_at,updated_at FROM marketing_campaigns ORDER BY CASE status WHEN 'draft' THEN 0 WHEN 'approved' THEN 1 WHEN 'scheduled' THEN 2 ELSE 3 END,COALESCE(scheduled_at,created_at) ASC LIMIT 100");return NextResponse.json(q.rows,{headers:{"Cache-Control":"no-store"}})}
 catch{return NextResponse.json({error:"No se pudieron consultar las campañas"},{status:503,headers:{"Cache-Control":"no-store"}})}
}
