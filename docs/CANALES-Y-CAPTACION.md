# LM · Captación, WhatsApp Business y descubrimiento

## Radar privado

Dirección → Radar web muestra hallazgos de venta directa y solicitudes explícitas de compra. Cada registro conserva enlace público, fecha de consulta, plazo de revalidación, intención, clasificación y evidencia resumida. No implica titularidad, disponibilidad ni consentimiento de contacto. Excluir agencias, anuncios que rechacen intermediarios y fuentes no verificables. Nunca publicar estos inmuebles como inventario de LM ni recopilar nombres, teléfonos, correos o domicilios particulares. No enviar mensajes automáticos. El agente diario revisa fuentes públicas y solo agrega hallazgos nuevos o cambios verificables; en Claude, `lm_oportunidades` consulta el radar, `lm_guardar_oportunidad` guarda una fuente privada revisada y autorizada por Luis (alcance `lm:import`).

## WhatsApp Cloud API

El canal está preparado para un número propio de WhatsApp Business. No se activa con una clave de Meta Muse, una API de generación de contenido ni una cuenta personal de otra organización. En [WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview), el titular o administrador autorizado configura la cuenta WABA, el número y una app de Meta. No migrar un número existente ni alterar un negocio ajeno sin revisar el impacto.

Configura en Vercel Production, en el proyecto LM únicamente:

- `LM_WHATSAPP_WABA_ID`: ID de cuenta WhatsApp Business.
- `LM_WHATSAPP_PHONE_NUMBER_ID`: identificador del número (no el teléfono visible).
- `LM_WHATSAPP_TOKEN`: token autorizado con `whatsapp_business_messaging`; para administración/lectura, permisos correspondientes confirmados en Meta. Variable sensible.
- `LM_WHATSAPP_APP_SECRET`: secreto de la app, variable sensible.
- `LM_WHATSAPP_VERIFY_TOKEN`: valor aleatorio (mínimo 24 caracteres), variable sensible; se usa el mismo valor en Meta.
- `LM_WHATSAPP_API_VERSION`: versión de Graph autorizada por Meta (por defecto v27.0).

No pegar secretos en chat, documentos, capturas, repositorio o cliente web. En Meta suscribe los eventos `messages` a `https://inmobiliaria.luismurillo.co/api/whatsapp/webhook`; la verificación GET usa el token y POST valida HMAC SHA-256, WABA y número. La bandeja privada no se activa hasta completar y aprobar el aviso de privacidad y `LM_WHATSAPP_ENABLED=1`. La prueba read-only de cuenta en Radar web muestra la identidad del número confirmada por Meta, no confirma recepción de mensajes. La recepción real se comprueba con un mensaje iniciado voluntariamente por una persona autorizada. Los archivos multimedia no se descargan ni se publican automáticamente.

`LM_WHATSAPP_SEND_ENABLED=1` habilita respuestas manuales de texto tras una confirmación explícita, solo dentro de la ventana de servicio de 24 horas a partir del mensaje entrante válido. No crea plantillas, no hace campañas, no envía frío ni reintenta automáticamente estados inciertos. Un estado aceptado por la API no es entrega; el webhook confirma enviado/entregado/leído/fallido. No activar envíos de costo sin revisar precios y permisos.

## Visibilidad pública

- https://inmobiliaria.luismurillo.co/comprar-casa
- https://inmobiliaria.luismurillo.co/vender-casa
- https://inmobiliaria.luismurillo.co/sitemap.xml
- https://inmobiliaria.luismurillo.co/robots.txt

Las guías públicas son HTML renderizado, con canonical y datos estructurados de negocio/servicio basados en información publicada. OAI-SearchBot puede acceder a las páginas públicas; rutas privadas conservan protección y noindex. Los inmuebles solo se indexan cuando existe una ficha pública real. No afirmar aprobación de Google o ranking de ChatGPT. Para Google, añade y verifica la propiedad dominio `luismurillo.co` desde [Search Console](https://search.google.com/search-console), copia el TXT exacto en DNS Vercel y envía el sitemap. Para ChatGPT, consulta [Business Hub](https://chatgpt.com/business-hub) y solicita el perfil solo si Luis o su representante autorizado es elegible. No crear otra identidad de negocio ni usar una categoría falsa. La aparición y el ranking dependen de los buscadores.

## Contacto humano y propuestas privadas

El radar muestra un texto distinto para oferta y demanda, basado únicamente en la intención y zona declaradas. No requiere obtener teléfonos ni nombres. Dirección puede registrar una oportunidad en CRM únicamente con fuente vigente revalidada, identidad comprobada, canal exacto y consentimiento o solicitud expresa de contacto, con una referencia a la evidencia y aviso de privacidad aprobado. No se admite una publicación como autorización. El alta y el borrador se registran juntos; una fuente y un canal de expediente no se duplican automáticamente.

En el CRM se puede redactar, guardar y revisar una propuesta de correo/WhatsApp. La aprobación confirma texto, destinatario y permiso vigente. Luego Dirección puede preparar el enlace manual de correo o WhatsApp; ese paso **no envía** ni acredita una comunicación. La entrega se produce en el canal externo bajo control del operador y se registra después si realmente ocurrió. El enlace manual no sustituye políticas de cada canal y requiere comprobar bajas/revocaciones. No hay servicio SMTP o integración de correo contratado ni conectado por esta función.

La bandeja WhatsApp muestra conversaciones de los últimos 100 mensajes almacenados, ordenadas por remitente, con estados recibidos del proveedor. La clasificación de un mensaje y las sugerencias son deterministas: compra/renta consulta únicamente el conteo de fichas públicas activas y nunca afirma existencia de un inmueble concreto; documentos, crédito, precio, negociación, citas y quejas se derivan a Luis; posibles bajas no producen respuesta. Solo propone una respuesta privada que Luis puede editar y revisar. No se llama a modelos externos ni se hace un envío autónomo. El envío por WhatsApp Cloud API permanece condicionado a la activación explícita de Meta, privacidad, ventana de servicio, confirmación humana y configuración autorizada; las pruebas no hacen peticiones reales a Meta.

### Opción Meta Business Agent (no configurada)

Referencia oficial: https://developers.facebook.com/documentation/meta-business-agent/changelog/. Comprobar elegibilidad del negocio, permisos efectivos, disponibilidad y política de datos. En algunos portafolios Meta indica que WhatsApp Business Inbox y Meta Business Agent no pueden estar activos a la vez: **no deshabilitar Inbox ni cambiar el número sin coordinarlo con Luis**. Evaluar primero Agent Test / modo ALLOWLISTED_ONLY según elegibilidad, permisos y términos actuales; no asumir que toda cuenta dispone de ese modo ni registrar método de pago sin autorización. Antes de conectar conversaciones, comprobar que se pueden correlacionar turnos mediante las APIs y webhooks realmente habilitados, validar su identidad y firma, deduplicar, limitar a la cuenta propia e incorporar estados de control de conversación (Thread Control) y derivación humana. No hay llamadas de Meta Business Agent implementadas ni alta en producción. El flujo de sugerencias privadas anterior no depende de esa opción y sigue siendo útil durante la revisión de cuenta, privacidad y canales.

### Otro contexto de conversación: recordatorios y actualizaciones

El radar permite registrar evidencia de oferta de renta y búsqueda de renta además de venta y compra. La generación de textos usa el saludo de la hora de Ciudad de México y, para una demanda, propone únicamente hasta tres fichas del catálogo publicado cuya zona y operación coincidan exactamente y cuya fuente esté vigente. No afirma que los requisitos/atascos del cliente estén resueltos ni que el inmueble siga disponible sin confirmación. Si no hay coincidencia, no inventa opciones.

En cada expediente se consultan seguimientos pendientes con fecha y responsable (si existe), negociaciones registradas y tareas internas de proyectos relacionados. Un seguimiento tiene fecha de agenda **interna por defecto**: solo tras confirmar y documentar que el plazo corresponde al cliente puede ligarse a una propuesta basada en esa fecha. Una actualización de negociación requiere confirmar que el estado real puede comunicarse al cliente. El borrador conserva la referencia y estado de origen; si se modifica/completa el pendiente o cambia la negociación, no se aprueba ni se prepara el canal con ese texto antiguo. Las tareas de agencia generan recordatorios internos copiables para el responsable, jamás texto de cliente. No hay plazo legal supuesto ni documentos específicos inventados; el asesor revisa cada contenido y su permiso.

Los expedientes con documentación pendiente solo ofrecen borrador al cliente cuando el documento está asignado al cliente, el expediente sigue abierto y existe fecha de vencimiento. Los plazos internos de agencia son recordatorios copiables para la persona responsable, no mensajes al cliente. Cada borrador de seguimiento, gestión o expediente conserva la referencia de autorización de compartir estado/plazo, fuente y revisión; un cambio de estado, fecha o responsabilidad exige una nueva propuesta antes de aprobarla o prepararla.
