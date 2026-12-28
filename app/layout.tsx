import type { Metadata } from "next";
import "./globals.css";
import "./internal-lm.css";
import BrandFrame from "./components/BrandFrame";
export const metadata:Metadata={title:"Luis Murillo Inmobiliaria · Aguascalientes",description:"Compra, venta, traspaso y renta. Agenda tu cita con Luis Murillo Inmobiliaria.",icons:{icon:"/lm-icon.svg"}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body><BrandFrame>{children}</BrandFrame></body></html>;}
