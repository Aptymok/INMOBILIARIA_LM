import {DOCUMENT_MIMES,DIRECT_DOCUMENT_MAX_BYTES,matchesSignature,requireDirector,routeFailure,privateJson} from "@/lib/documents";
import {NextRequest} from "next/server";
import {createHash} from "node:crypto";
import {db} from "@/lib/db";
import {validUuid,limited} from "@/lib/validation";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 try{
 await requireDirector(req);const id=req.nextUrl.searchParams.get("contactId")||"";
 if(!validUuid(id))return privateJson({error:"Identificador inválido"},400);
 const {rows}=await db().query("SELECT id,filename,mime_type,size_bytes,sha256,created_at,reviewed_at FROM documents WHERE contact_id=$1 ORDER BY created_at DESC",[id]);return privateJson(rows);
 }catch(e){return routeFailure(e,"No se pudo recuperar documentos");}
}
export async function POST(req:NextRequest){
 try{
 const actor=await requireDirector(req,true);
 const declaredSize=Number(req.headers.get("content-length")||0);
 if(declaredSize>DIRECT_DOCUMENT_MAX_BYTES+64*1024)return privateJson({error:"Usa transferencia por bloques para archivos grandes"},413);
 const form=await req.formData();const id=String(form.get("contactId")||"");
 const f=form.get("file");if(!validUuid(id)||!(f instanceof File))return privateJson({error:"Contacto y archivo requeridos"},400);
 if(!DOCUMENT_MIMES.has(f.type)||!f.size||f.size>DIRECT_DOCUMENT_MAX_BYTES)return privateJson({error:"Formato no permitido o archivo mayor a 4 MiB: usa transferencia por bloques hasta 8 MiB"},400);
 const content=Buffer.from(await f.arrayBuffer());
 if(!matchesSignature(f.type,content))return privateJson({error:"El contenido del archivo no corresponde al formato declarado"},400);
 const sha=createHash("sha256").update(content).digest("hex");
 const ocr=limited(form.get("ocrText"),10000);const reviewed=form.get("reviewed")==="true";
 if(ocr&&!reviewed)return privateJson({error:"El texto OCR requiere revisión humana"},400);
 const client=await db().connect();
 try{
 await client.query("BEGIN");
 // Lock the parent contact to serialize duplicate checks for this dossier.
 await client.query("SELECT id FROM contacts WHERE id=$1 FOR UPDATE",[id]);
 const existing=await client.query("SELECT id FROM contacts WHERE id=$1",[id]);if(!existing.rowCount){await client.query("ROLLBACK");return privateJson({error:"Contacto no encontrado"},404);}
 const same=await client.query("SELECT id FROM documents WHERE contact_id=$1 AND sha256=$2 LIMIT 1",[id,sha]);
 if(same.rows.length){await client.query("ROLLBACK");return privateJson({error:"Este archivo ya fue incorporado al expediente.",documentId:same.rows[0].id},409);}
 const {rows}=await client.query("INSERT INTO documents(contact_id,filename,mime_type,size_bytes,sha256,file_bytes,ocr_text,reviewed_by,reviewed_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,filename,sha256",[id,limited(f.name,200)||"archivo",f.type,f.size,sha,content,ocr||null,reviewed?actor.username:null,reviewed?new Date():null]);
 await client.query("INSERT INTO activity_log(contact_id,actor,action,details) VALUES ($1,$2,'document.uploaded',$3::jsonb)",[id,actor.username,JSON.stringify({documentId:rows[0].id,sha256:sha,ocrReviewed:reviewed})]);
 await client.query("COMMIT");return privateJson(rows[0],201);
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
 }catch(e){return routeFailure(e,"No fue posible almacenar el documento");}
}
