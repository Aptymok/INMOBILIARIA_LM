import {NextRequest,NextResponse} from "next/server";
import {db} from "@/lib/db";import {validUuid} from "@/lib/validation";
import {requireDirector,privateBinary,routeFailure,sha256} from "@/lib/documents";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 try{
  await requireDirector(req);
  const {id}=await params;if(!validUuid(id))return new NextResponse("Inválido",{status:400});
  const {rows}=await db().query("SELECT filename,mime_type,file_bytes,sha256,size_bytes FROM documents WHERE id=$1",[id]);
  if(!rows.length)return new NextResponse("No encontrado",{status:404});
  const doc=rows[0],bytes:Buffer=doc.file_bytes;
  if(bytes.length!==doc.size_bytes||sha256(bytes)!==doc.sha256)return new NextResponse("No se pudo comprobar la integridad",{status:409,headers:{"Cache-Control":"no-store"}});
  return privateBinary(new Uint8Array(bytes),doc.mime_type,doc.filename,doc.sha256);
 }catch(e){return routeFailure(e,"No se pudo recuperar el documento");}
}
