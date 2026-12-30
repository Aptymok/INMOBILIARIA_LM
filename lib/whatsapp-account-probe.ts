/** Narrow read-only Graph API check. A number lookup alone cannot prove WABA routing. */
type ProbeConfig={token:string;phoneId:string;waba:string;version:string};
type ProbeResult={verified:boolean;phoneVerified:boolean;membershipVerified:boolean;displayPhone?:string|null;verifiedName?:string|null;reason?:string};
type Requester=typeof fetch;
export async function verifyMetaAccount(c:ProbeConfig,request:Requester=fetch):Promise<ProbeResult>{
 const no=(phoneVerified:boolean,reason:string):ProbeResult=>({verified:false,phoneVerified,membershipVerified:false,reason});
 if(!c.token||!/^\d{5,30}$/.test(c.phoneId)||!/^\d{5,30}$/.test(c.waba)||!/^v\d{1,3}\.\d{1,2}$/.test(c.version))return no(false,'Configuración de Meta incompleta.');
 const root='https://graph.facebook.com/'+c.version+'/';
 const timeout=AbortSignal.timeout(10000), init={headers:{Authorization:'Bearer '+c.token},signal:timeout,cache:'no-store' as const,redirect:'error' as const};
 let phoneVerified=false;
 try{
  const phone=await request(root+c.phoneId+'?fields=id,display_phone_number,verified_name',init);
  const record=await phone.json();
  if(!phone.ok||record?.id!==c.phoneId)return no(false,'Meta no confirmó el número configurado.');
  phoneVerified=true;
  // Never follow a returned paging URL; construct an authenticated Graph URL from its cursor only.
  let cursor:string|undefined;const seen=new Set<string>();
  for(let page=0;page<10;page++){
   const path=new URL(root+c.waba+'/phone_numbers');
   path.searchParams.set('fields','id');path.searchParams.set('limit','100');
   if(cursor)path.searchParams.set('after',cursor);
   const resp=await request(path.toString(),init);const data=await resp.json();
   if(!resp.ok||!Array.isArray(data?.data))return no(true,'Meta confirmó el número, pero no permitió verificar su pertenencia a la cuenta WABA. Revisa permisos de administración y configuración.');
   if(data.data.some((r:{id?:unknown})=>r?.id===c.phoneId)){
    return {verified:true,phoneVerified:true,membershipVerified:true,displayPhone:typeof record.display_phone_number==='string'?record.display_phone_number:null,verifiedName:typeof record.verified_name==='string'?record.verified_name:null};
   }
   if(!data.paging?.next)return no(true,'El número confirmado no aparece en la cuenta WABA configurada.');
   const after=data.paging?.cursors?.after;
   if(typeof after!=='string'||!after||after.length>4096||seen.has(after))return no(true,'No fue posible comprobar toda la lista de números de la cuenta WABA.');
   seen.add(after);cursor=after;
  }
  return no(true,'No fue posible comprobar toda la lista de números de la cuenta WABA; revisa la cuenta en Meta.');
 }catch{return no(phoneVerified,'No se pudo verificar la conexión completa con Meta.')}
}
