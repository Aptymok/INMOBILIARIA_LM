# Activación de canales LM — responsable del negocio

El despliegue no activa por sí mismo una cuenta de Meta, un bot, un remitente de correo o una autorización de publicación. **No copiar credenciales al repositorio, al chat ni a los expedientes.** Se configuran con autorización de Luis en el proyecto LM de Vercel.

## Datos que se deben confirmar
- Nombre legal del responsable de datos, domicilio comercial, correo o medio para derechos de privacidad, versión y URL del aviso aprobado; luego se habilita el formulario público. No deducir los datos legales de un usuario o dominio.
- Portafolio comercial de Meta del negocio, WABA, número de WhatsApp Business que Luis desea utilizar y estado actual (aplicación Business, API u otro proveedor). Página de Facebook, cuenta profesional de Instagram y administradores autorizados.
- Remitente de correo y permiso del titular. No se implementa ni se promete envío por SMTP/API hasta elegir un proveedor y verificar sus credenciales y autorización.
- Catálogo real: precio, disponibilidad, fotos con derechos, autorización de propietario y versión de la ficha.

## WhatsApp y Meta Business Agent
1. Confirmar si el número ya está operando. La opción de coexistencia de aplicación Business y API existe, pero su elegibilidad requiere verificación; no desconectar o migrar números a ciegas.
2. Obtener WABA ID, phone number ID, token autorizado, app secret, token aleatorio de verificación y versión de Graph aceptada por Meta. Guardar con el titular del negocio en Vercel, ámbito Production LM, sin exponer valores. Activar privacidad antes de recibir mensajes reales.
3. Configurar webhook HTTPS en `https://inmobiliaria.luismurillo.co/api/whatsapp/webhook`; suscribir eventos `messages`. Verificar cuenta y prueba inbound iniciada por un participante autorizado. Las propuestas de respuesta deben estar basadas en información real; cuando no hay certeza, derivar a Luis. No registrar una respuesta aceptada como entregada hasta recibir confirmación de proveedor.
4. Evaluar Meta Business Agent mediante elegibilidad, prueba de agente y audiencia limitada. La documentación de Meta distingue habilitación de agente y bandeja de WhatsApp (pueden resultar incompatibles). No modificar routing ni habilitar audiencia general sin aprobar números, costo y política de traspaso humano; no duplicar agentes. Las pruebas en una allowlist no acreditan conexión o producción general. La lectura de conversaciones y sincronización requieren permisos específicos, app suscrita y correlación de IDs; no asumir que el webhook existente observa todos los turnos del agente.
5. Si se elige continuar con el canal actual, mantener las propuestas de respuesta en LM, aprobación humana y mensajes de conversación abierta. No habilitar campañas pagadas/frías ni automatizar envío.

## Enlaces
- [WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview)
- [Meta Business Agent changelog (eligibilidad, Agent Test, allowlisting, thread control)](https://developers.facebook.com/documentation/meta-business-agent/changelog/)
- [Meta Business Suite](https://business.facebook.com/)
- [Instagram business assets](https://developers.facebook.com/docs/business-management-apis/business-asset-management/guides/instagram-accounts)
- [Page conversations](https://developers.facebook.com/docs/graph-api/reference/page/conversations)

## Criterio de aceptación
La página privada Integraciones solo muestra presencia de configuración, no secretos. Un estado de conexión debe verificarse con el proveedor antes de declararse. Aprobación interna de un borrador no equivale a mensaje o publicación enviados. Luis conserva autoridad sobre envío, difusión, gastos y agentes automáticos. Los procesos del cliente se mantienen privados; los datos de evaluación de SFI se reducen a indicadores agregados consentidos, sin nombres, direcciones ni expedientes.

## Difusión desde el calendario de inmuebles

Se puede trabajar hoy con borradores, fechas internas y descarga JPG de las fotos autorizadas. El JPG es una conversión del WEBP publicado: conserva el identificador SHA-256 de la fuente y agrega el hash de la conversión en cabeceras. No es una foto nueva ni acredita cumplimiento de todos los requisitos de cada plataforma. No se transfieren imágenes automáticamente.

**Facebook Page:** Luis confirma el ID de página, acceso de administración y capacidad CREATE_CONTENT; después se autoriza una app y un token de página con `pages_show_list`, `pages_read_engagement` y `pages_manage_posts`. Confirmar permisos, app review y versión de Graph antes de habilitar acciones. Referencia: [Page Photos](https://developers.facebook.com/docs/graph-api/reference/page/photos/). Puede seguir usando la publicación manual desde Business Suite mientras se activa.

**Instagram:** Luis confirma cuenta profesional, titularidad y modo de conexión elegido; la API con Instagram Login (no exige una página conectada) usa permisos `instagram_business_basic` y el permiso vigente de publicación del producto. Si se elige Facebook Login para la cuenta vinculada a la página, los permisos y token son diferentes. Confirmar el modo, scopes realmente concedidos, app review, formato/relación de aspecto, cuotas y flujo de creación→publicación antes de escribir. Referencia: [Instagram platform changelog](https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/).

**TikTok:** Luis confirma cuenta y consentimiento OAuth de la app; Content Posting API admite carga para edición nativa (`video.upload`) o Direct Post (`video.publish`). La publicación directa exige consulta de creador, elección de privacidad/interacciones, consentimiento explícito y auditoría de la app para visibilidad pública. Si la app no está auditada, no se puede declarar difusión pública. Un guion de LM no es un vídeo listo para enviar: preparar y revisar primero un archivo de medios con derechos. Referencias: [Content Posting API](https://developers.tiktok.com/docs/en/content-posting-api-overview), [Direct Post](https://developers.tiktok.com/docs/en/content-posting-api-get-started), [Content Sharing Guidelines](https://developers.tiktok.com/docs/en/content-sharing-guidelines).

Para los tres canales, mantener aprobación interna de texto, imágenes, ficha y fecha; comprobar nuevamente disponibilidad y versión, validar identidad del destinatario, no confundir una carga o contenedor con publicación, y registrar el identificador/estado devuelto por el proveedor. Un borrador manual exportado no es prueba de difusión. El consentimiento de publicación orgánica no autoriza publicidad pagada; eso requiere cuenta publicitaria, permisos, presupuesto explícito y evaluación de políticas aplicables a vivienda. No configurar gastos ni altas de campañas sin esta autorización.
