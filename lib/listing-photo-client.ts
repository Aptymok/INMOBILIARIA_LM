/** Reduce large camera uploads in the browser before the existing 3 MiB server limit.
 * Only technical resampling/compression: no alteration of depicted property or rights review.
 */
const allowed = new Set(['image/jpeg','image/png','image/webp']);
const inputLimit=25*1024*1024,requestLimit=3*1024*1024;
export async function prepareListingPhoto(file:File):Promise<File>{
 if(!allowed.has(file.type)||file.size<1)throw Error('Selecciona una foto JPEG, PNG o WebP.');
 if(file.size<=requestLimit)return file;
 if(file.size>inputLimit)throw Error('La foto original supera 25 MB. Exporta una copia más pequeña antes de incorporarla.');
 let bitmap:ImageBitmap;
 try{bitmap=await createImageBitmap(file,{imageOrientation:'from-image'})}catch{throw Error('El navegador no pudo leer la foto. Exporta a JPEG y vuelve a intentarlo.')}
 try{
  const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo preparar la copia de la foto.');
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  for(const quality of [0.87,0.78,0.65,0.5]){
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',quality));
   if(blob&&blob.type==='image/webp'&&blob.size>0&&blob.size<=requestLimit)return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.webp',{type:blob.type});
  }
  throw Error('No se pudo reducir la foto al límite de carga. Exporta una copia menor de 3 MB.');
 }finally{bitmap.close()}
}
