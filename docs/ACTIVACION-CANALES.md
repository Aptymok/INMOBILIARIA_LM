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
