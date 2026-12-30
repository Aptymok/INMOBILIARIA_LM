/** Same-origin private upload; retry is explicit by reselecting the identical file. */
async function hex(buffer:ArrayBuffer){
 const digest=await crypto.subtle.digest('SHA-256',buffer);return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
async function responseData(response:Response){
 const d=await response.json().catch(()=>({error:'No se recibió una respuesta válida: '+response.status}));
 return d;
}
export type TransferProgress=(value:{uploadId:string|null;sent:number;total:number})=>void;
export async function uploadDocument(contactId:string,file:File,ocrText:string,reviewed:boolean,onProgress:TransferProgress){
 if(file.size<1||file.size>8*1024*1024)throw Error('Tamaño inválido: máximo 8 MiB');
 const hash=await hex(await file.arrayBuffer());
 const initial=await fetch('/api/documents/uploads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contactId,filename:file.name,mimeType:file.type,sizeBytes:file.size,sha256:hash,ocrText,reviewed})});
 const start=await responseData(initial);
 if(start.uploadId)onProgress({uploadId:start.uploadId,sent:0,total:file.size});
 if(!initial.ok)throw Error(start.error);
 if(start.state==='complete'){if(start.document?.sha256!==hash)throw Error('No se confirmó el SHA-256 del documento');onProgress({uploadId:null,sent:file.size,total:file.size});return start.document;}
 const received=new Set<number>(start.received||[]),chunkBytes=Number(start.chunkBytes);
 if(chunkBytes!==1024*1024||!start.uploadId)throw Error('Transferencia incompatible');
 let sent=0;
 for(let index=0;index<Math.ceil(file.size/chunkBytes);index++){
  const slice=file.slice(index*chunkBytes,Math.min(file.size,(index+1)*chunkBytes));
  if(!received.has(index)){
   const content=await slice.arrayBuffer();
   const r=await fetch('/api/documents/uploads/'+start.uploadId+'?index='+index,{method:'PUT',headers:{'Content-Type':'application/octet-stream','X-LM-Chunk-SHA256':await hex(content)},body:content});
   if(!r.ok)throw Error((await responseData(r)).error);
  }
  sent+=slice.size;onProgress({uploadId:start.uploadId,sent,total:file.size});
 }
 const completed=await fetch('/api/documents/uploads/'+start.uploadId,{method:'POST'}),d=await responseData(completed);
 if(!completed.ok||d.state!=='complete'||d.document?.sha256!==hash)throw Error(d.error||'No se confirmó el SHA-256 del documento');
 onProgress({uploadId:null,sent:file.size,total:file.size});return d.document;
}
export async function cancelUpload(uploadId:string){const r=await fetch('/api/documents/uploads/'+uploadId,{method:'DELETE'});if(!r.ok)throw Error((await responseData(r)).error);}
