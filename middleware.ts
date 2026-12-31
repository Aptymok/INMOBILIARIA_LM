import {NextRequest,NextResponse} from 'next/server';
import {actorFromRequest,sameOrigin,json} from './lib/auth';
const aliases:Record<string,string>={'/.well-known/oauth-protected-resource':'/api/mcp/resource-metadata','/.well-known/oauth-protected-resource/api/mcp':'/api/mcp/resource-metadata','/.well-known/oauth-authorization-server':'/api/mcp/server-metadata'};
export async function middleware(req:NextRequest){
 const path=req.nextUrl.pathname;
 if(aliases[path]){const url=req.nextUrl.clone();url.pathname=aliases[path];return NextResponse.rewrite(url)}
 const publicPage=['/','/comprar-casa','/vender-casa','/privacidad','/condiciones','/cookies','/datos','/soporte'].includes(path)||/^\/propiedad\/[0-9a-f-]{36}$/i.test(path);
 if(publicPage){const res=NextResponse.next();const origin=process.env.LM_PUBLIC_ORIGIN;try{if(origin&&new URL(origin).origin===origin&&new URL(origin).protocol==='https:')res.headers.set('Link','<'+origin+path+'>; rel="canonical"')}catch{}return res}
 if(/^\/propiedad\/[0-9a-f-]{36}$/i.test(path)||path==='/sitemap.xml'||path==='/robots.txt'||path==='/api/public/events'||path==='/api/public/listings'||/^\/api\/public\/listings\/[0-9a-f-]{36}\/photos\/[0-9a-f-]{36}$/i.test(path))return NextResponse.next();
 if(path==='/login'){const response=NextResponse.next();response.headers.set('X-Robots-Tag','noindex, nofollow');return response}
 if(['/api/facebook/webhook','/api/whatsapp/webhook','/api/mcp','/api/mcp/register','/api/mcp/authorize','/api/mcp/token','/api/mcp/resource-metadata','/api/mcp/server-metadata','/login','/api/auth/login','/api/auth/logout','/','/api/intake','/privacidad','/condiciones','/cookies','/datos','/soporte'].includes(path))return NextResponse.next();
 let actor;try{actor=await actorFromRequest(req)}catch{return json({error:'No se pudo verificar la sesión. Comprueba la base de datos.'},503)}
 if(!actor)return new NextResponse('Autenticación requerida. Acceso individual: /login',{status:401,headers:{'WWW-Authenticate':'Basic realm="Inmobiliaria LM"','Cache-Control':'no-store'}});
 const advisorPaths=['/mi-trabajo','/api/mi-trabajo','/api/mi-trabajo/tasks'];
 if(actor.role==='advisor'&&!advisorPaths.includes(path))return path.startsWith('/api/')?json({error:'Acceso no autorizado'},403):NextResponse.redirect(new URL('/mi-trabajo',req.url));
 if(actor.id&& !['GET','HEAD','OPTIONS'].includes(req.method)&&!sameOrigin(req))return json({error:'Origen no autorizado'},403);
 const headers=new Headers(req.headers);for(const name of ['x-lm-actor','x-lm-role','x-lm-user-id'])headers.delete(name);
 headers.set('x-lm-actor',actor.username);headers.set('x-lm-role',actor.role);if(actor.id)headers.set('x-lm-user-id',actor.id);
 const res=NextResponse.next({request:{headers}});res.headers.set('Cache-Control','no-store');res.headers.set('X-Robots-Tag','noindex, nofollow');return res;
}
export const config={runtime:'nodejs',matcher:['/((?!_next/static|_next/image|favicon.ico|lm-fonts/|lm-icon.svg|api/documents$|api/documents/uploads(?:/[^/]+)?$).*)']};
