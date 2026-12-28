import type {Metadata} from 'next';import {publicOrigin} from './public-catalogue';
export const businessName='Luis Murillo Inmobiliaria';
export function canonical(path:string){const base=publicOrigin();return base?base+path:null}
export function publicMetadata(path:string,title:string,description:string):Metadata{const url=canonical(path);return {title,description,robots:{index:true,follow:true},...(url?{alternates:{canonical:url},openGraph:{title,description,url,siteName:businessName,locale:'es_MX',type:'website'}}:{}),twitter:{card:'summary',title,description}}}
export function entity(){const url=canonical('');if(!url)return null;return {'@context':'https://schema.org','@type':'RealEstateAgent','@id':url+'/#asesor-inmobiliario',name:businessName,alternateName:'Luis Murillo · Asesor inmobiliario',url,telephone:'+524492870553',areaServed:{'@type':'AdministrativeArea',name:'Aguascalientes, México'},description:'Asesoría inmobiliaria en Aguascalientes para compra, venta, traspaso, renta y gestiones relacionadas.'}}
export function safelyJson(value:unknown){return JSON.stringify(value).replace(/</g,'\\u003c')}
