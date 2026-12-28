# LM HUB — MCP, Excel y campañas

## Qué hace esta versión

LM no llama a un proveedor de modelos. GPT o Claude ejecutan la investigación y el razonamiento desde su propia conversación; el servidor MCP de LM ofrece acceso autenticado a inventario, actividad de equipo importada, casos de demostración, reportes y campañas.

El HUB conserva los resultados y los presenta. No hay un proceso autónomo en segundo plano.

## Configuración de producción

En el proyecto Vercel de LM, configura estas variables en Production y Preview:

- \`ADMIN_USER\`: usuario administrador de LM.
- \`ADMIN_PASSWORD\`: contraseña larga, aleatoria y exclusiva de LM.
- \`DATABASE_URL\`: conexión PostgreSQL propia de LM, con TLS.
- \`LM_MCP_ENABLED=1\`.
- \`LM_MCP_ORIGIN=https://<dominio-estable-de-LM>\` (sin barra final).

No reutilices credenciales ni bases de datos de SFI. No publiques secretos en el repositorio, en archivos Excel ni en conversaciones.

Antes de activar MCP, ejecuta \`npm run db\` una vez con la conexión de la base de LM. El migrador aplica las migraciones SQL numeradas de forma ordenada.

## Conectar Claude

1. Abre Claude → Customize → Connectors.
2. Añade un conector personalizado.
3. Usa la URL pública exacta \`https://inmobiliaria-lm.vercel.app/api/mcp\`.
4. Selecciona autenticación OAuth y, en OAuth client, usa **Register automatically**.
5. Conecta e inicia sesión en LM con tu cuenta individual de dirección. Lee el consentimiento y confirma depósito de importaciones si lo necesitas.
6. Activa el conector en la conversación.

Claude ofrece conectores remotos MCP también en el plan Free, con límite de un conector personalizado para usuarios Free.

## Conectar ChatGPT

En una cuenta y espacio de trabajo que permita servidores MCP personalizados, abre Plugins → Add custom MCP server, introduce la misma URL y completa OAuth. La disponibilidad de acciones de escritura depende del plan y de los permisos del espacio de trabajo; la documentación actual de OpenAI limita el MCP completo con escritura a Business y Enterprise/Edu, mientras que Pro dispone de lectura.

## Primer encargo recomendado para GPT o Claude

```text
Prepara el informe operativo de LM de hoy. Consulta el inventario propio, las propiedades importadas desde Excel, el trabajo por responsable, las actividades, la agenda y las campañas existentes. Investiga oportunidades inmobiliarias comparables en Aguascalientes usando tus fuentes públicas disponibles y conserva los enlaces y fechas. Separa claramente lo registrado por LM, lo declarado en Excel, la evidencia externa, las inferencias y lo que no se conoce. Identifica pendientes por responsable y campañas que todavía requieren revisión. Prepara propuestas de casas, estrategia comercial y contenido para redes. Guarda los reportes y campañas como borradores en LM únicamente cuando Luis confirme. No envíes mensajes ni publiques contenido.
```

## Qué puede hacer el asistente

- Consultar propiedades registradas y su estado declarado. `lm_resumen` devuelve conteos de preparación operativa, proyectos sin responsable/tareas, expedientes, inventario publicado y estados de captación y medición, sin nombres ni datos de contacto.
- Leer la última hoja Excel persistida, agrupada por responsable y estado.
- Leer las actividades mapeadas desde Excel.
- Consultar pendientes de agenda agregados.
- Guardar reportes de casas, estrategia, pendientes y respuestas.
- Crear borradores de campañas para Instagram, Facebook, TikTok, WhatsApp y LinkedIn.
- Consultar campañas y devolverlas a Luis para revisión.

## Importación Excel

La vista local del Excel no se persiste automáticamente. Para guardar una hoja:

1. Carga el libro \`.xlsx\` en el HUB.
2. Selecciona la hoja y confirma las columnas de equipo (Responsable, Estado, Actividad) y, si contiene inventario, las columnas de clave, inmueble, municipio, colonia, tipo, operación, precio y disponibilidad.
3. Marca el consentimiento de almacenamiento.
4. Guarda la hoja en LM.

LM conserva los valores y fórmulas de las filas de esa hoja. El conector MCP solo expone las columnas que se mapearon y confirmaron para equipo e inventario; no expone el resto de celdas ni teléfonos/correos que pudieran existir en el libro. El archivo original no se modifica.

## Campañas

GPT o Claude puede crear una campaña como borrador. Un administrador puede aprobarla, registrar una fecha de programación o pausarla desde \`/campanas\`. Esos cambios son estados internos. No publican contenido ni envían mensajes a redes sociales.

## Alcance y controles

- Los tokens de acceso duran una hora y se renuevan mediante refresh token rotativo cuando se concede \`offline_access\`.
- Los códigos OAuth son de un solo uso y usan PKCE S256.
- La autorización exige una cuenta activa de dirección y consentimiento. El recurso OAuth se mantiene vinculado a la URL canónica aunque el cliente registrado de Claude omita el parámetro opcional de compatibilidad; un recurso incorrecto es rechazado.
- Los reportes y campañas son borradores; sus afirmaciones y fuentes requieren revisión.
- Los datos reales de clientes, teléfonos, documentos y expedientes no se exponen mediante las herramientas MCP de esta versión.
- Las actividades importadas reflejan lo escrito en Excel; no prueban productividad ni desempeño.
- Existen cuentas individuales de dirección y asesor, sesiones y revocación. Solo dirección puede autorizar el MCP. No compartas una cuenta entre empleados.
- No hay envío de WhatsApp, recepción de mensajes ni publicación automática en redes sociales.

## Validación antes de abrir a la empresa

La CI ejecuta pruebas de compilación, OAuth/PKCE, protección del consentimiento, renovación de tokens, importación de Excel, aislamiento de campos no mapeados, lectura de equipo, creación idempotente de campañas y rechazo de publicación automática.
