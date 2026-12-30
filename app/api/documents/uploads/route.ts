import {NextRequest} from "next/server";
import {db} from "@/lib/db";
import {limited,validUuid} from "@/lib/validation";
import {DOCUMENT_CHUNK_BYTES,DOCUMENT_MAX_BYTES,DOCUMENT_MIMES,DocumentBoundaryError,requireDirector,routeFailure,privateJson} from "@/lib/documents";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function POST(req:NextRequest){
 try{
  const actor=await requireDirector(req,true),b=await req.json().catch(()=>null);
  const id=String(b?.contactId||""),filename=limited(b?.filename,200),mime=String(b?.mimeType||"");
  const size=b?.sizeBytes,sha=String(b?.sha256||""),ocr=limited(b?.ocrText,10000),reviewed=b?.reviewed===true;
  if(!validUuid(id)||!filename||!DOCUMENT_MIMES.has(mime)||!Number.isInteger(size)||size<1||size>DOCUMENT_MAX_BYTES||! /^[a-f0-9]{64}$/.test(sha))throw new DocumentBoundaryError(400,"Archivo o metadatos inválidos: máximo 8 MB, JPG/PNG/WebP/PDF");
  if(ocr&&!reviewed)throw new DocumentBoundaryError(400,"El texto OCR requiere revisión humana");
  const c=await db().connect();
  try{
   await c.query("BEGIN");
   await c.query("SELECT pg_advisory_xact_lock(hashtext($1))",["lm-document-upload:"+actor.username]);
   if(!(await c.query("SELECT id FROM contacts WHERE id=$1 FOR UPDATE",[id])).rowCount)throw new DocumentBoundaryError(404,"Contacto no encontrado");
   // Bound retained provisional data to 24h; never purge original documents.
   await c.query("DELETE FROM lm_document_uploads WHERE actor=$1 AND expires_at<=now()",[actor.username]);
   const existing=await c.query("SELECT id,filename,sha256 FROM documents WHERE contact_id=$1 AND sha256=$2 LIMIT 1",[id,sha]);
   if(existing.rowCount){await c.query("COMMIT");return privateJson({state:"complete",document:existing.rows[0],reused:true});}
   const pending=await c.query("SELECT * FROM lm_document_uploads WHERE contact_id=$1 AND actor=$2 AND sha256=$3 AND document_id IS NULL AND expires_at>now() ORDER BY created_at DESC LIMIT 1",[id,actor.username,sha]);
   let uploadId:string;
   if(pending.rowCount){
    const old=pending.rows[0];uploadId=old.id;
    if(old.size_bytes!==size||old.mime_type!==mime||old.filename!==filename||old.ocr_text!==(ocr||null)||old.ocr_reviewed!==reviewed){
     await c.query("COMMIT");return privateJson({state:"conflict",uploadId,error:"Existe una transferencia pendiente para estos mismos bytes con otros datos. Conserva los datos originales o cancela la transferencia antes de volver a empezar."},409);
    }
   }else{
    // Fair-use limit: serialize starts on contact; open transfers have bounded size and TTL.
    const quota=await c.query("SELECT count(*)::int n FROM lm_document_uploads WHERE actor=$1 AND document_id IS NULL AND expires_at>now()",[actor.username]);
    if(quota.rows[0].n>=16)throw new DocumentBoundaryError(429,"Hay demasiadas transferencias pendientes. Cancela o termina alguna antes de continuar.");
    uploadId=(await c.query("INSERT INTO lm_document_uploads(contact_id,actor,filename,mime_type,size_bytes,sha256,ocr_text,ocr_reviewed) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",[id,actor.username,filename,mime,size,sha,ocr||null,reviewed])).rows[0].id;
   }
   const chunks=(await c.query("SELECT chunk_index FROM lm_document_upload_chunks WHERE upload_id=$1 ORDER BY chunk_index",[uploadId])).rows.map(x=>x.chunk_index);
   await c.query("COMMIT");return privateJson({state:"open",uploadId,chunkBytes:DOCUMENT_CHUNK_BYTES,received:chunks},pending.rowCount?200:201);
  }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
 }catch(e){return routeFailure(e,"No se pudo iniciar la transferencia");}
}
