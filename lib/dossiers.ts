/** Versioned operational prompts, not a universal legal/credit requirements list. */
export const DOSSIER_TEMPLATE_VERSION="lm-checklist-2026-12-29-v1";
export const dossierOperations=["purchase","sale"] as const;
export const financingRoutes=["unknown","cash","bank","infonavit"] as const;
export type DossierOperation=typeof dossierOperations[number];
export type FinancingRoute=typeof financingRoutes[number];
export type DossierPrompt={key:string;stage:string;label:string;guidance:string;sourceRef:string;sourceUrl:string|null};
const lm="Guía operativa LM; confirmar con cliente y profesionales responsables.";
const infonavit="https://portalmx.infonavit.org.mx/wps/portal/infonavitmx/mx2/derechohabientes/quiero_credito/";
const infonavitDocs="https://portalmx.infonavit.org.mx/wps/wcm/connect/5533bb6b-262f-4855-b9ec-d3106baaa141/Requisitos_y_documentos_Comprar.pdf?CVID=nX-ZgNE&MOD=AJPERES";
const registry="https://tramites.aguascalientes.gob.mx/alfabetico.php?letra=C";
const tracking="https://eservicios2.aguascalientes.gob.mx/seguot/seguimientomovil/RegistroPropiedadComercio.aspx";
const civil="https://tramites.aguascalientes.gob.mx/download/normateca/D20250905122229_CODIGO%20CIVIL%20DEL%20ESTADO%20DE%20AGUASCALIENTES.pdf#page=322";
const prompt=(key:string,stage:string,label:string,guidance:string,sourceRef=lm,sourceUrl:string|null=null):DossierPrompt=>({key,stage,label,guidance,sourceRef,sourceUrl});
export function dossierChecklist(operation:DossierOperation,financing:FinancingRoute):DossierPrompt[]{
 const base=[
  prompt("mandate","Inicio","Alcance y autorización de la operación","Confirmar representación, roles y alcance con el cliente. Conservar evidencia solo si corresponde. No sustituye contrato profesional."),
  prompt("parties","Inicio","Identificación y datos necesarios","Solicitar al responsable del trámite qué datos necesita de cada parte. Recoger solo los necesarios y conservarlos en el expediente privado."),
  operation==="purchase"?
   prompt("purchase_terms","Operación","Condiciones de compra y financiación","Confirmar presupuesto, inmueble, oferta y modalidad. No afirmar capacidad de crédito hasta contar con una fuente competente."):
   prompt("sale_terms","Operación","Condiciones de venta y representación","Confirmar titularidad/representación, precio, condiciones y autorización expresa de comercialización. No publicar sin la aprobación correspondiente."),
  prompt("property_title","Operación","Título y situación registral","Revisar con notaría los antecedentes de propiedad y solicitar las comprobaciones registrales pertinentes. No declarar propiedad o libertad de gravámenes basándose solo en el CRM.","Gobierno de Aguascalientes, catálogo de trámites: Certificado de Libertad o Existencia de Gravámenes (consultado 29 dic 2026).",registry),
  prompt("financial_terms","Operación","Adeudos, pagos y costos","Confirmar con las partes y la notaría qué adeudos, gravámenes, costos, impuestos y pagos son aplicables. Guardar los comprobantes pertinentes.")
 ];
 if(financing==="infonavit")base.push(
  prompt("infonavit_route","Financiación","Modalidad y precalificación","Confirmar modalidad y pasos aplicables en Mi Cuenta Infonavit con el titular. No recopilar contraseñas ni declarar aprobación.","Infonavit, Quiero un crédito (consultado 29 dic 2026).",infonavit),
  prompt("infonavit_docs","Financiación","Documentación aplicable al crédito","Consultar requisitos vigentes para modalidad y circunstancias; cotejar con el asesor/instituto. No marcar como obligatoria una lista genérica.","Infonavit, Requisitos y documentos — Comprar (consultado 29 dic 2026).",infonavitDocs),
  prompt("infonavit_appraisal","Financiación","Avalúo y revisión técnica","Verificar si corresponde avalúo y unidad autorizada según el tipo de vivienda. Conservar la confirmación del responsable.","Infonavit, Requisitos y documentos — Comprar (consultado 29 dic 2026).",infonavitDocs),
  prompt("infonavit_receipt","Financiación","Trámite y comprobación ante Infonavit","Registrar solo el folio, aviso o constancia efectivamente recibido cuando corresponda; confirmar instrucciones con notaría. El sitio no presenta ni aprueba solicitudes.","Infonavit, Requisitos y documentos — Comprar (consultado 29 dic 2026).",infonavitDocs)
 );
 else if(financing==="bank")base.push(prompt("bank_route","Financiación","Requisitos de la entidad financiera","Confirmar producto, vigencia y documentos directamente con la entidad. No registrar aprobación sin evidencia."));
 else if(financing==="cash")base.push(prompt("cash_route","Financiación","Modalidad de pago por confirmar","Confirmar forma y condiciones de pago con las partes y notaría. No registrar transferencias que no se hayan comprobado."));
 else base.push(prompt("unknown_route","Financiación","Modalidad pendiente de confirmar","Confirmar con las partes la modalidad real; agregar las verificaciones específicas requeridas por la entidad responsable."));
 base.push(
  prompt("notary_scope","Notaría","Notaría y documentación particular","Acordar el alcance con la notaría responsable, confirmar requisitos vigentes y resolver observaciones antes de formalizar. El CRM no dicta requisitos legales universales.","Gobierno de Aguascalientes, Código Civil, art. 2188, fuente consultada 29 dic 2026: escritura pública.",civil),
  prompt("notary_signature","Notaría","Formalización y comprobantes","Confirmar con notaría la formalización aplicable, firmas, comprobantes y pasos posteriores. El sitio no firma escrituras.","Gobierno de Aguascalientes, Código Civil, art. 2188, fuente consultada 29 dic 2026.",civil),
  prompt("registration","Cierre","Seguimiento registral y entrega","Anotar el folio/volante y la constancia de seguimiento si existe; verificar resultado y entrega con el responsable. No confundir trámite iniciado con inscrito.","Instituto Registral y Catastral de Aguascalientes, consulta de volantes, consultado 29 dic 2026.",tracking),
  prompt("close","Cierre","Cierre interno y originales","Revisar expediente y pendientes, confirmar entregables con el cliente. El cierre interno no certifica propiedad, crédito ni conclusión de trámite externo.")
 );return base;
}
