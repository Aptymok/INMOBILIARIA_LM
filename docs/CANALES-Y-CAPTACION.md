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
