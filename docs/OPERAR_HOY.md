# Luis Murillo Inmobiliaria — guía de operación

## Acceso

- Sitio comercial: https://inmobiliaria.luismurillo.co/
- Consola privada: https://inmobiliaria.luismurillo.co/login
- Conector de Claude y otros clientes MCP: https://inmobiliaria-lm.vercel.app/api/mcp

Usa una cuenta individual. La plataforma no requiere una suscripción extra a un CRM ni una API de IA para operar. Los costos de infraestructura, dominios y servicios externos son independientes. Las cuentas deben entregarse por un medio seguro, nunca en el repositorio.

## Primer día

1. En **Dirección**, consulta los conteos de expedientes, proyectos, tareas, inventario y las acciones pendientes. Los enlaces llevan a la pantalla correspondiente. Cero registros no significa que una capacidad esté deshabilitada.
2. En **Equipo**, crea cuentas de asesor solamente para colaboradores reales y asigna sus expedientes. Un asesor observa únicamente su trabajo y los expedientes asignados; no tiene acceso administrativo. Dirección puede suspender el acceso.
3. En **Clientes**, revisa los datos importados y clasifica cada contacto según la evidencia: comprador, vendedor, captación u otro servicio. No inventes información faltante. En **Libros** se conservan los archivos completos y sus hojas; en **Entradas** se revisa la fila de origen y se confirma la incorporación. No se modifica el Excel original.
4. En **Proyectos**, usa los filtros sin responsable/sin tareas/planificados. Elige un proyecto y edita su objetivo, responsable, fecha, contacto e inmueble. Crea las tareas necesarias, con responsable, plazo y prioridad. Los cambios de estado se registran y no se termina un proyecto con tareas abiertas. No se reasignan tareas anteriores al cambiar al responsable del proyecto.
5. En **Agenda**, programa gestiones y vincula contactos con propiedades. Registra cada comunicación realmente realizada en el CRM y su próximo seguimiento.
6. En **Inmuebles / utilidad**, incorpora las captaciones revisadas y sus costos. En **Agenda / Operaciones** registra inventario real y verifica disponibilidad. En **Catálogo** prepara las fichas, con fotografías revisadas, descripción, precio, autorización y disponibilidad. Publicar es una acción explícita; reservar o cerrar retira automáticamente la ficha pública.
7. En **Operaciones comerciales**, registra negociación, contrato, reserva, cierre, comisiones y cobros con sus fechas, montos y evidencia. En **Proyectos** conserva partidas, presupuestos y costos reales.
8. En **Métricas**, consulta eventos agregados propios. No son visitantes únicos ni conversiones atribuidas. Las plataformas externas requieren autorización y fuentes conectadas; si no existen, no se muestran datos inventados.

## Antes de abrir el formulario de captación

El formulario público solo se activa al configurar y aprobar identidad legal del responsable, domicilio, medio de contacto para derechos de privacidad, versión y URL del aviso. Luis debe proporcionar y confirmar dichos datos; no se deducen del dominio ni del correo. El sitio y el teléfono público pueden estar disponibles mientras tanto. No se publica información privada de los contactos.

Variables de producción: `LM_PRIVACY_CONTROLLER`, `LM_PRIVACY_ADDRESS`, `LM_PRIVACY_CONTACT`, `LM_PRIVACY_VERSION`, `LM_PRIVACY_NOTICE_URL`, `LM_PRIVACY_APPROVED=1`, `LM_PUBLIC_INTAKE_ENABLED=1`. No activar antes de aprobación real. `LM_PUBLIC_ORIGIN` identifica el sitio público; `LM_MCP_ORIGIN` identifica exclusivamente el recurso OAuth estable y no debe cambiar sin migración coordinada.

## Mantenimiento y verificación

El código y migraciones viven en el repositorio, y los datos privados en la base dedicada LM. No depositar hojas, documentos, sesiones o claves reales en GitHub. Las pruebas de CI usan una base desechable y datos ficticios; no alteran producción. Los respaldos, retención, permisos y restauración deben revisarse periódicamente. Las campañas pueden prepararse y aprobarse internamente; no se envían automáticamente ni imputan gastos de publicidad.
