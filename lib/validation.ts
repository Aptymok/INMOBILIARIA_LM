export function limited(value:unknown,max:number) {return typeof value==="string"?value.trim().slice(0,max):"";}
export function validUuid(v:string) {return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);}
export function errorMessage(e:unknown){console.error(e);return "No se pudo completar la operación.";}
/** Explicitly reject contact data pasted into the wrong fields. Do not invent or truncate phone digits. */
export function contactFieldError(name:string,phone:string,email:string):string|null{
 if(!name.trim()||! /\p{L}/u.test(name)||/@|https?:\/\//i.test(name)||/(?:\d[\s().+-]*){7,}/.test(name))return 'El nombre no debe contener un teléfono, correo ni enlace. Usa su campo correspondiente.';
 if(phone&&(!/^\+?[0-9() .-]+$/.test(phone)||!/^\d{7,15}$/.test(phone.replace(/\D/g,''))))return 'El teléfono debe contener de 7 a 15 dígitos (más el prefijo o separadores).';
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return 'Correo electrónico inválido.';
 return null;
}
