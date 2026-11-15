# Plan para terminar el proyecto

Estado al 14-11-2026. Une dos auditorías independientes: la de Codex (GPT-6.1 Terra, solo lectura) y la de Claude (con pruebas reales contra el servidor local). Es el punto de partida para quien siga desarrollando.

**Resumen:** la base funciona en local:
- landing de Temple;
- constructor con IA;
- panel de ventas;
- entrega digital;
- correos de prueba;
- píxeles.

**Todavía no se puede vender de verdad.** Faltan los pagos con tarjeta reales, el contenido que se entrega, los correos reales y publicar la API y el panel. El constructor depende del disco y de programas de este computador.

## Decisiones de la dueña (14-11-2026)

- **Producto mínimo viable:** lanzar Temple en Chile **este mes**. La usuaria del panel es solo ella.
- **Constructor y panel en local.** Deben quedar listos para funcionar en línea, pero no se suben todavía.
- **Landings subidas a mano** a Hostinger con el ZIP. Más adelante, publicación automática. El panel verifica la URL pública ("Publicada y al día").
- **En línea, lo mínimo:** la API de ventas (checkout, webhook, acceso, correos), idealmente como aplicación Node.js en Hostinger, y las entregas en Supabase Storage.
- **Solo Chile:** Mercado Pago y transferencia. La pasarela internacional viene después; ella evaluará Lemon Squeezy o Paddle.
- **Productos físicos:** siempre por **dropshipping** (AliExpress u otros proveedores).
- **IA:** Codex en local; MiniMax en línea más adelante.
- **Nueva prioridad: constructor conversacional.** La IA pregunta y rellena todos los campos, acepta fotos en el chat, genera imágenes si faltan y tiene micrófono para dictar.
- **Desarrollo:** el encargo completo para Fable 5.2 está en [`PROMPT-FABLE.md`](PROMPT-FABLE.md). Ese archivo manda sobre el orden de este plan.

Responsable de cada ítem: **[D]** = la dueña (cuentas, datos, dinero, decisiones) · **[Dev]** = desarrollo.
Esfuerzo: S (horas) · M (1–2 días) · L (varios días).

---

## Ya corregido en esta auditoría

- **Fuga del archivo de secretos** (encontrada por Claude, no por Codex).
  - El servidor local entregaba `.env.local` (clave secreta de Supabase y contraseña de la base de datos) con una ruta como `/..%5c..%5c.env.local`.
  - Además escuchaba en toda la red local (192.168.x.x), no solo en el computador.
  - También servía `producto.json`, `chat.json`, `revision.json` e `historial/`.
  - Corregido en `server/dev.mjs`: rutas seguras por carpeta, archivos internos bloqueados y el servidor solo escucha en `127.0.0.1`. Verificado con 12 ataques: todos dan 404, y las páginas normales siguen funcionando.
  - **[D] Recomendado:** rotar en Supabase la *secret key* y la contraseña de la base de datos, y ponerlas en `.env.local`. No sabemos si alguien de la misma red alcanzó a usar esa ruta.

---

## Fase 0 — Decisiones y contenido (antes de todo)

| # | Qué | Quién | Esfuerzo |
|---|---|---|---|
| 0.1 | **Control de versiones:** el proyecto no está en git. Hacer `git init` y crear un repositorio privado en GitHub antes de que trabaje otro modelo, para poder revisar y deshacer cada cambio. | Dev + [D] cuenta GitHub | S |
| 0.2 | Datos del vendedor: nombre o razón social, RUT, domicilio, correos de contacto y de garantía, fecha de publicación de los términos. | [D] | S |
| 0.3 | Subir los entregables reales en el panel (Precios y bonos → "Qué recibe el cliente"): la guía (zip, web o PDF), "Temple para dos" y el registro imprimible. | [D] | S |
| 0.4 | **Bono "Audios guiados":** no existen los archivos. Hay que crearlos o quitar el bono de la oferta. | [D] | M |
| 0.5 | Comprar el dominio y decidir los subdominios (landing, panel, API). | [D] | S |
| 0.6 | Elegir la pasarela internacional (no PayPal): Stripe, dLocal Go, Lemon Squeezy o Paddle. Las dos últimas emiten y gestionan impuestos por ti. | [D] | S |
| 0.7 | Boletas y tributación: hoy el comprobante es el correo. Definir con contador cuándo emitir boletas (SII) y cómo se integra. | [D] | M |
| 0.8 | Definir el alcance del proyecto: preguntas abiertas al final de este documento. | [D] | S |

## Fase 1 — Base segura y publicable

| # | Qué | Quién | Esfuerzo |
|---|---|---|---|
| 1.1 | **Separar entornos:** proyecto Supabase de producción (el actual "Landing-Zero" queda como prueba), variables por entorno y validación al arrancar (falta una variable → error claro). | Dev + [D] | M |
| 1.2 | **Publicar la API** como Supabase Edge Functions: checkout, order, access, descargar, visit, product, admin y webhooks. Restringir CORS a los dominios propios. | Dev | L |
| 1.3 | **Publicar el panel** (estático) y conectarlo a la API publicada. Exigir MFA para administradores. | Dev | M |
| 1.4 | **Publicar las landings:** exportación o despliegue con una lista explícita de archivos públicos (nunca `producto.json`, fichas, historial ni privado). Configurar la dirección de la API (`api.base`). | Dev | M |
| 1.5 | **Bandera de prueba confiable:** hoy el navegador puede marcar su propia orden como "de prueba" (`test:true`, `?prueba=1`) y esconderla de "Datos reales". En modo live, ignorar esa marca. | Dev | S |
| 1.6 | **Las órdenes con tarjeta se marcan siempre como prueba** (`b.gateway !== 'transfer'` en `api/handlers.mjs:118`). Hay que cambiarlo al conectar las pasarelas reales, o las ventas reales no aparecerán en "Datos reales". | Dev | S |
| 1.7 | **Datos de cliente sobrescritos:** cualquiera que compre con un correo existente cambia el nombre y el teléfono de ese cliente. Guardar los datos en la orden y no reescribir al cliente sin verificación. | Dev | S |
| 1.8 | Límites de abuso: frecuencia de checkout, visitas e intentos de acceso; tamaño de cuerpo; política RLS de `visits` (hoy se puede insertar libremente). | Dev | M |
| 1.9 | Tokens de acceso: hoy van en la URL y no caducan. Agregar caducidad y renovación por correo ("reenviar mi acceso"), y revocarlos al reembolsar. | Dev | M |
| 1.10 | Respaldo y monitoreo: copias de la base, alertas de errores, registros sin datos personales, latido para que el proyecto gratuito de Supabase no se pause. | Dev + [D] | M |

## Fase 2 — Cobrar y entregar de verdad

| # | Qué | Quién | Esfuerzo |
|---|---|---|---|
| 2.1 | **Mercado Pago** (Checkout Pro) con webhook firmado → `markPaid`. Probar en sandbox: aprobado, rechazado, pendiente y reembolso. | Dev + [D] credenciales | L |
| 2.2 | **Pasarela internacional** elegida en 0.6, con webhook. | Dev + [D] | L |
| 2.3 | **Máquina de estados del pago:** transiciones atómicas, idempotencia (doble clic y webhooks repetidos no crean órdenes ni correos duplicados) y no reactivar una orden reembolsada. | Dev | M |
| 2.4 | **Entregas en Supabase Storage privado** con URL firmada de corta duración desde la Edge Function (hoy se leen del disco). | Dev | M |
| 2.5 | **Correo real:** cuenta de Resend con el dominio verificado (SPF/DKIM), `EMAIL_FROM` y `SUPPORT_EMAIL`, reintentos y registro de fallos visible en el panel. | Dev + [D] DNS | M |
| 2.6 | Transferencia: datos bancarios en el entorno de producción, instrucciones claras y confirmación desde el panel. Para extranjeros, decidir si se ofrece o no. | [D] + Dev | S |
| 2.7 | **Compra real controlada** de punta a punta: pago, correo, descarga y reembolso. Conciliar con Mercado Pago. | [D] + Dev | S |

## Fase 3 — Operación diaria y medición

| # | Qué | Quién | Esfuerzo |
|---|---|---|---|
| 3.1 | **Métricas truncadas:** el panel lee como máximo 1.000 órdenes y calcula los KPI con eso. Hacer agregados en el servidor y paginar la tabla. | Dev | M |
| 3.2 | **Totales mezclan monedas:** `customers.total_spent` suma CLP con centavos de USD. Separar por moneda. | Dev | S |
| 3.3 | Zona horaria única (America/Santiago) en filtros "Hoy/7 días/30 días" y en los gráficos. | Dev | S |
| 3.4 | Reembolso real: hoy solo marca el estado. Llamar a la API de la pasarela, revocar el acceso y ajustar los totales. | Dev | M |
| 3.5 | Avisos de venta (correo o WhatsApp) y resumen diario. | Dev | S |
| 3.6 | Gasto publicitario por campaña → costo por venta y ROAS (cargarlo a mano o importarlo). | Dev + [D] | M |
| 3.7 | Rendimiento de la landing: `img/` pesa 20 MB (incluye 6 fotos antiguas sin uso). Borrar las que no se usan, servir imágenes en WebP/AVIF con tamaños por pantalla y medir con Lighthouse en el celular. | Dev | S |
| 3.8 | Detalles de UI pendientes: en el celular se ven dos botones "Comprar" (cabecera y barra fija); limpiar las landings de prueba (`zz-tipos`, `prueba-asistente`). | Dev + [D] | S |
| 3.9 | Accesibilidad y SEO revisados en el navegador: contraste, foco, textos alternativos, imagen para compartir, sitemap y robots. | Dev | M |

## Fase 4 — Constructor publicado y productos físicos

| # | Qué | Quién | Esfuerzo |
|---|---|---|---|
| 4.1 | **El constructor solo funciona en este computador:** escribe archivos en disco, usa ffmpeg y el CLI de Codex. Para el panel publicado hay que llevar `producto.json`, versiones, chat y medios a la base de datos y Storage, y procesar la IA y ffmpeg en un trabajador aparte. Mientras tanto se puede seguir construyendo en local y publicar el resultado. | Dev | L |
| 4.2 | **IA en el panel publicado:** usar proveedores con clave de API (ya existe la configuración de OpenAI, Claude, DeepSeek y MiniMax). Codex con la cuenta de ChatGPT solo funciona en local. Guardar las claves cifradas en el servidor. | Dev | M |
| 4.3 | Edición simultánea: bloquear o versionar para que dos guardados no se pisen. | Dev | S |
| 4.4 | **Plantilla P1 para productos físicos:** dirección, región y comuna; costo de envío; stock; página "Sigue tu pedido"; estados de despacho en el panel. Después P2 (packs) y P3 (dolor → alivio). | Dev + [D] | L |
| 4.5 | Calidad de los textos de la IA: el revisor mide la "huella de IA", pero no si el texto vende. Agregar criterios de persuasión y siempre revisión humana. | Dev | M |

## Calidad del código (transversal)

- **No hay pruebas automáticas.** Crear pruebas de los flujos críticos: checkout, precios con adicionales, webhook, acceso y descarga, construir landing y comparar Temple.
- Parte del código escrito por Codex está en líneas muy largas (`server/builder.mjs`, `panel/builder.js`). Formatearlo y dividirlo en módulos antes de seguir creciendo.
- Validar el esquema (`plantillas/p4-infoproducto/esquema.json`) en el panel y en el servidor con la misma fuente.

---

## Preguntas abiertas de alcance (para conversar)

1. ¿El panel es **solo para ti** o lo usarán otras personas, por ejemplo clientes o socios? Eso define permisos, planes y si el constructor debe estar publicado.
2. ¿Cuántos productos esperas tener en 6 meses, digitales y físicos? Define si el constructor publicado es prioridad o si basta con construir en local.
3. ¿Productos físicos con stock propio o dropshipping, es decir, un proveedor que envía? Cambia la logística, los estados y las integraciones.
4. ¿Qué países además de Chile? Afecta las pasarelas, las monedas, los impuestos y los textos legales.
5. ¿Quieres cupones, packs o venta adicional después de la compra (upsell de un clic)?
6. ¿Afiliados o comisiones para terceros que vendan tus productos?
7. ¿Las landings van en un dominio cada una o todas bajo un mismo dominio (`midominio.com/producto`)?

---

## Comparación de auditorías

| Hallazgo | Codex | Claude |
|---|---|---|
| Pagos con tarjeta simulados, sin webhooks | ✓ | ✓ |
| Entregables de Temple vacíos | ✓ | ✓ |
| Constructor acoplado al disco local | ✓ | ✓ |
| **Fuga de `.env.local` por ruta `..\`** | ✗ (solo un aviso genérico) | ✓ comprobado y corregido |
| **Servidor abierto a la red local** | ✗ | ✓ corregido |
| Proyecto sin git | ✗ | ✓ |
| Marca de prueba controlada por el navegador | ✗ | ✓ |
| Órdenes con tarjeta siempre como prueba | Parcial | ✓ |
| Sobrescritura de datos de cliente | ✗ | ✓ |
| Métricas truncadas a 1.000 órdenes | ✓ | ✗ |
| Totales que mezclan monedas | ✓ | ✗ |
| Correos duplicados al confirmar el pago | ✓ | ✗ |
| Tokens de acceso sin caducidad | ✓ | ✗ |

Codex fue más exhaustivo en la lógica de negocio. Claude encontró, comprobándolos en el servidor, los problemas de seguridad más graves.
