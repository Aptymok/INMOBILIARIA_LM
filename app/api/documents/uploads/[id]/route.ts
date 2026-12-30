import {NextRequest} from "next/server";
import type {PoolClient} from "pg";
import {db} from "@/lib/db";
import {validUuid} from "@/lib/validation";
import {DOCUMENT_CHUNK_BYTES,DocumentBoundaryError,matchesSignature,requireDirector,routeFailure,privateJson,sha256} from "@/lib/documents";
export const runtime="nodejs";export const dynamic="force-dynamic";
type Params={params:Promise<{id:string}>};
async function stage(c:PoolClient,id:string,actor:string){
 if(!validUuid(id))throw new DocumentBoundaryError(400,"Transferencia inválida");
 const q=await c.query("SELECT * FROM lm_document_uploads WHERE id=$1 AND actor=$2 AND expires_at>now() FOR UPDATE",[id,actor]);
 if(!q.rowCount)throw new DocumentBoundaryError(404,"Transferencia no disponible");
 return q.rows[0];
}
async function transaction<T>(fn:(c:PoolClient)=>Promise<T>){
 const c=await db().connect();try{await c.query("BEGIN");const result=await fn(c);await c.query("COMMIT");return result;}catch(err){await c.query("ROLLBACK");throw err;}finally{c.release();}
}
export async function PUT(req:NextRequest,{params}:Params){
 try{
  const actor=await requireDirector(req,true),{id}=await params;
  const raw=req.nextUrl.searchParams.get("index");const index=raw===null?-1:Number(raw);
  const hash=req.headers.get("x-lm-chunk-sha256")||"";
  const length=Number(req.headers.get("content-length")||0);
  if(!Number.isInteger(index)||index<0||index>7||! /^[a-f0-9]{64}$/.test(hash)||length>DOCUMENT_CHUNK_BYTES)throw new DocumentBoundaryError(400,"Bloque inválido");
  // Bound body reads even when Content-Length is unavailable.
  const reader=req.body?.getReader();if(!reader)throw new DocumentBoundaryError(400,"Bloque vacío");
  const pieces:Uint8Array[]=[];let n=0;
  try{while(true){const {value,done}=await reader.read();if(done)break;n+=value.length;if(n>DOCUMENT_CHUNK_BYTES){await reader.cancel();throw new DocumentBoundaryError(413,"Bloque demasiado grande");}pieces.push(value);}}finally{reader.releaseLock();}
  const body=Buffer.concat(pieces);if(!body.length||sha256(body)!==hash)throw new DocumentBoundaryError(400,"No coincide la integridad del bloque");
  const result=await transaction(async c=>{
   const u=await stage(c,id,actor.username);
   if(u.document_id)throw new DocumentBoundaryError(409,"Transferencia finalizada");
   const needed=Math.min(DOCUMENT_CHUNK_BYTES,u.size_bytes-index*DOCUMENT_CHUNK_BYTES);
   if(needed<=0||body.length!==needed)throw new DocumentBoundaryError(400,"Longitud de bloque incorrecta");
   const old=await c.query("SELECT chunk_sha256 FROM lm_document_upload_chunks WHERE upload_id=$1 AND chunk_index=$2",[id,index]);
   if(old.rowCount){if(old.rows[0].chunk_sha256!==hash)throw new DocumentBoundaryError(409,"El índice ya contiene otros bytes");return {state:"stored",index,reused:true};}
   await c.query("INSERT INTO lm_document_upload_chunks(upload_id,chunk_index,chunk_sha256,chunk_bytes) VALUES($1,$2,$3,$4)",[id,index,hash,body]);return {state:"stored",index,reused:false};
  });return privateJson(result);
 }catch(e){return routeFailure(e,"No se pudo almacenar el bloque");}
}
export async function POST(req:NextRequest,{params}:Params){
 try{
  const actor=await requireDirector(req,true),{id}=await params;
  const result=await transaction(async c=>{
   // Acquire the parent lock first, preserving lock order against initialization.
   if(!validUuid(id))throw new DocumentBoundaryError(400,"Transferencia inválida");
   const owner=await c.query("SELECT contact_id FROM lm_document_uploads WHERE id=$1 AND actor=$2 AND expires_at>now()",[id,actor.username]);
   if(!owner.rowCount)throw new DocumentBoundaryError(404,"Transferencia no disponible");
   if(!(await c.query("SELECT id FROM contacts WHERE id=$1 FOR UPDATE",[owner.rows[0].contact_id])).rowCount)throw new DocumentBoundaryError(404,"Contacto no encontrado");
   const u=await stage(c,id,actor.username);
   if(u.document_id){const d=await c.query("SELECT id,filename,sha256 FROM documents WHERE id=$1",[u.document_id]);if(!d.rowCount)throw new DocumentBoundaryError(409,"Resultado no disponible");return {state:"complete",document:d.rows[0],reused:true};}
   const chunks=(await c.query("SELECT chunk_index,chunk_sha256,chunk_bytes FROM lm_document_upload_chunks WHERE upload_id=$1 ORDER BY chunk_index",[id])).rows;
   const expected=Math.ceil(u.size_bytes/DOCUMENT_CHUNK_BYTES);
   if(chunks.length!==expected||chunks.some((r,i)=>r.chunk_index!==i||sha256(r.chunk_bytes)!==r.chunk_sha256))throw new DocumentBoundaryError(409,"Aún faltan bloques o no se pudo verificar su integridad");
   const content=Buffer.concat(chunks.map(r=>r.chunk_bytes));
   if(content.length!==u.size_bytes||sha256(content)!==u.sha256||!matchesSignature(u.mime_type,content))throw new DocumentBoundaryError(422,"El original no coincide con el SHA-256, longitud o formato declarado; cancela y vuelve a empezar");
   // Same contact lock and duplicate rule as legacy upload.
   const old=await c.query("SELECT id,filename,sha256 FROM documents WHERE contact_id=$1 AND sha256=$2 LIMIT 1",[u.contact_id,u.sha256]);let doc;
   if(old.rowCount)doc=old.rows[0];
   else{
    doc=(await c.query("INSERT INTO documents(contact_id,filename,mime_type,size_bytes,sha256,file_bytes,ocr_text,reviewed_by,reviewed_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,filename,sha256",[u.contact_id,u.filename,u.mime_type,u.size_bytes,u.sha256,content,u.ocr_text,u.ocr_reviewed?actor.username:null,u.ocr_reviewed?new Date():null])).rows[0];
    await c.query("INSERT INTO activity_log(contact_id,actor,action,details) VALUES($1,$2,'document.uploaded',$3::jsonb)",[u.contact_id,actor.username,JSON.stringify({documentId:doc.id,sha256:u.sha256,ocrReviewed:u.ocr_reviewed,transfer:"chunked-v1"})]);
   }
   await c.query("UPDATE lm_document_uploads SET document_id=$2 WHERE id=$1",[id,doc.id]);
   await c.query("DELETE FROM lm_document_upload_chunks WHERE upload_id=$1",[id]);
   return {state:"complete",document:doc,reused:Boolean(old.rowCount)};
  });return privateJson(result,result.reused?200:201);
 }catch(e){return routeFailure(e,"No se pudo verificar y finalizar la transferencia");}
}
export async function DELETE(req:NextRequest,{params}:Params){
 try{
  const actor=await requireDirector(req,true),{id}=await params;
  await transaction(async c=>{const u=await stage(c,id,actor.username);if(u.document_id)throw new DocumentBoundaryError(409,"No se elimina un documento original desde una transferencia");await c.query("DELETE FROM lm_document_uploads WHERE id=$1",[id]);});
  return privateJson({state:"cancelled"});
 }catch(e){return routeFailure(e,"No se pudo cancelar la transferencia");}
}
