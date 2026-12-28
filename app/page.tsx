import PublicLM from './components/PublicLanding';import {entity,publicMetadata,safelyJson} from '@/lib/public-seo';
export const dynamic='force-dynamic';
export function generateMetadata(){return publicMetadata('','Luis Murillo · Asesor inmobiliario en Aguascalientes','Compra, venta, traspaso y renta de inmuebles en Aguascalientes. Consulta opciones, valoración y asesoría con Luis Murillo Inmobiliaria.')}
export default function Home(){const data=entity();return <>{data&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:safelyJson(data)}}/>}<PublicLM/></>}
