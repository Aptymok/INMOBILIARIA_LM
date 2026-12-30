import {actorFromRequest,sameOrigin} from "@/lib/auth";
import {NextRequest,NextResponse} from "next/server";
import {createHash} from "node:crypto";
export const DOCUMENT_MAX_BYTES=8*1024*1024;
export const DOCUMENT_CHUNK_BYTES=1024*1024;
export const DIRECT_DOCUMENT_MAX_BYTES=4*1024*1024;
export const DOCUMENT_MIMES=new Set(["image/jpeg","image/png","image/webp","application/pdf"]);
export const sha256=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
export function matchesSignature(mime:string,b:Buffer) {
 if(mime==="application/pdf")return b.subarray(0,5).toString("ascii")==="%PDF-";
 if(mime==="image/png")return b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(mime==="image/jpeg")return b[0]===255&&b[1]===216&&b[2]===255;
 if(mime==="image/webp")return b.subarray(0,4).toString()==="RIFF"&&b.subarray(8,12).toString()==="WEBP";
 return false;
}
export class DocumentBoundaryError extends Error{constructor(public status:number,message:string){super(message);}}
export async function requireDirector(req:NextRequest,mutating=false){
 const actor=await actorFromRequest(req);
 if(!actor)throw new DocumentBoundaryError(401,"Autenticación requerida");
 if(actor.role!=="director")throw new DocumentBoundaryError(403,"Acceso no autorizado");
 if(mutating&&!sameOrigin(req))throw new DocumentBoundaryError(403,"Origen no autorizado");
 return actor;
}
export function privateJson(data:unknown,status=200){return NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});}
export function routeFailure(err:unknown,message:string){
 if(err instanceof DocumentBoundaryError)return privateJson({error:err.message},err.status);
 console.error(message);return privateJson({error:message},500);
}
// Stream bounded, preverified data instead of a buffered >4.5 MB function response.
export function privateBinary(bytes:Uint8Array,mime:string,filename:string,hash?:string){
 let offset=0;
 const stream=new ReadableStream<Uint8Array>({pull(controller){
  if(offset>=bytes.byteLength){controller.close();return;}
  const end=Math.min(offset+DOCUMENT_CHUNK_BYTES,bytes.byteLength);
  controller.enqueue(bytes.subarray(offset,end));offset=end;
 }});
 const safe=filename.replace(/[\u0000-\u001f\u007f]/g,"_");
 const encoded=encodeURIComponent(safe).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
 return new NextResponse(stream,{headers:{"Content-Type":mime,"Content-Disposition":'attachment; filename="archivo"; filename*=UTF-8\'\''+encoded,"X-Content-Type-Options":"nosniff","Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow",...(hash?{"X-LM-SHA256":hash}:{})}});
}
