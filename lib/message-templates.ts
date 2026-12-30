// Deterministic private suggestion. No external text is executed or sent.
export function timeGreeting(now=new Date()){const hour=Number(new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',hour:'numeric',hourCycle:'h23'}).format(now));return hour<12&&hour>=5?'Buenos días':hour>=12&&hour<19?'Buenas tardes':'Buenas noches'}
export function opportunityMessage(intent:'seller'|'buyer'|'landlord'|'renter',zone:string,options:{title:string;url:string}[]=[]){
 const location=zone.trim().replace(/\s+/g,' ').slice(0,100),hello=timeGreeting()+'. Soy Luis Murillo, asesor inmobiliario.';
 const place=location?' en '+location:'',ending=' ¿Qué día te conviene? Si prefieres no recibir más mensajes, con gusto lo respeto.';
 if(intent==='seller'||intent==='landlord'){const operation=intent==='seller'?'venta':'renta';return {subject:'¿Podemos conversar sobre la '+operation+'?',body:hello+' Vi tu anuncio de '+operation+place+'. ¿Te interesaría conocer una opción de apoyo para promocionar y gestionar la '+operation+'? Si te parece, podemos conversar sin compromiso y revisar cómo trabajas actualmente.'+ending}}
 const operation=intent==='buyer'?'comprar':'rentar';
 const catalogue=options.length?' Hay fichas publicadas en esa zona que podrían interesarte (sujeto a requisitos y confirmación de disponibilidad): '+options.map(o=>o.title.replace(/\s+/g,' ').slice(0,140)+' '+o.url).join(' · ')+'.':'';
 return {subject:'¿Te puedo apoyar con tu búsqueda?',body:hello+' Vi que estás buscando '+operation+' una propiedad'+place+'.'+catalogue+' Si te interesa, podemos conversar sin compromiso sobre tus necesidades y revisar opciones reales disponibles.'+ending}
}
export function followupMessage(due:string){const date=new Intl.DateTimeFormat('es-MX',{dateStyle:'long',timeStyle:'short',timeZone:'America/Mexico_City'}).format(new Date(due));return {subject:'Confirmación de seguimiento acordado',body:timeGreeting()+'. Soy Luis Murillo, asesor inmobiliario. Quisiera confirmar contigo el pendiente acordado para '+date+'. ¿La fecha sigue vigente? Si falta alguna información, podemos revisar el siguiente paso por un canal adecuado.'}}
const dealStages:Record<string,string>={interested:'interés registrado',visit:'visita',negotiating:'negociación',formalized:'formalización',contract:'contrato',closed:'cierre'};
export function dealMessage(stage:string){return {subject:'Actualización de tu gestión inmobiliaria',body:timeGreeting()+'. Soy Luis Murillo. Tenemos registrada tu gestión en la etapa de '+(dealStages[stage]||'revisión')+'. Quisiera confirmar contigo el siguiente paso y aclarar cualquier información pendiente. ¿Te conviene que conversemos?'}}
export function contactMessage(){return {subject:'Seguimiento inmobiliario',body:'Hola. Soy Luis Murillo, asesor inmobiliario. Si tu solicitud inmobiliaria sigue vigente, ¿te gustaría que coordinemos un momento para revisar qué necesitas y cuál sería el siguiente paso? Quedo atento.'}}
export type ReplySuggestion={kind:'human_review'|'catalogue'|'clarify'|'opt_out',body:string|null,reason:string};
const normalized=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function isOptOutText(text:string){return /\b(stop|darme de baja|cancelar suscripcion)\b|no (?:me |quiero que me )?(?:contact|escrib|mand)|no (?:deseo|quiero) recibir|dejen de/.test(normalized(text))}
export function suggestReply(text:string,liveCount:number,origin:string|null):ReplySuggestion{
 const v=normalized(text);
 if(isOptOutText(text))return {kind:'opt_out',body:null,reason:'Posible solicitud de no contacto. No enviar publicidad; revisar y respetar la solicitud.'};
 if(/precio|cuanto|comision|negocia|oferta|descuento|contrato|notari|escritura|infonavit|credit|hipotec|deposit|pago|document|ine\b|curp\b|cita|visita|agendar|urgente|queja|reclamo|hablar.*(humano|persona|luis)|asesor/.test(v))return {kind:'human_review',body:'Gracias por escribirnos. Luis revisará personalmente tu consulta para confirmar la información y el siguiente paso. No envíes documentos personales ni realices pagos por este chat hasta que Luis te indique un canal seguro.',reason:'Revisión humana requerida; no compromete precio, visita, trámite, disponibilidad ni cobro.'};
 if(/vender|venta|propietario|captacion/.test(v))return {kind:'human_review',body:'Gracias por escribirnos. Luis puede revisar contigo cómo apoyar la promoción y venta de tu propiedad, sin compromiso. ¿En qué municipio se encuentra?',reason:'Solicitud de servicio; derivar al asesor para verificar términos y requisitos.'};
 if(/busco|comprar|alquilar|rentar|disponib|catalogo|propiedad|inmueble|casa/.test(v)){
  if(liveCount>0&&origin)return {kind:'catalogue',body:'Gracias por escribirnos. Puedes revisar nuestro catálogo actual en '+origin+'; la disponibilidad se confirma con Luis. ¿Buscas comprar o rentar, y en qué zona?',reason:'Enlace al catálogo autorizado y actualmente publicado; no promete propiedades ni precios.'};
  return {kind:'human_review',body:'Gracias por escribirnos. Luis puede revisar tu búsqueda y confirmar las opciones disponibles. ¿Buscas comprar o rentar, y en qué zona?',reason:'No hay catálogo público confirmado para ofrecer opciones concretas.'};
 }
 return {kind:'clarify',body:'Hola, gracias por escribirnos. ¿En qué podemos apoyarte: comprar, vender, rentar o dar seguimiento a una operación? Luis dará continuidad a tu solicitud.',reason:'Solicita únicamente una aclaración, sin interpretar ni inventar datos.'};
}
