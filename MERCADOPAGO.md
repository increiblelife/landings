# Integración de Mercado Pago (Checkout Pro) — Chile

Pasarela elegida para el lanzamiento: **Mercado Pago Checkout Pro**. El sistema crea un "botón de pago" por cada orden, con el monto exacto. La persona paga en Mercado Pago y Mercado Pago avisa al sistema, que entrega el producto automáticamente.

Fuentes oficiales: [notificaciones de Checkout Pro](https://www.mercadopago.cl/developers/en/docs/checkout-pro-preferences/payment-notifications), [webhooks](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/additional-content/notifications/webhooks), [credenciales](https://www.mercadopago.cl/developers/es/docs/checkout-api/additional-content/your-integrations/credentials), [salir a producción](https://www.mercadopago.cl/developers/es/docs/checkout-api-orders/go-to-production), [prompt oficial de integración de Checkout Pro para agentes IA](https://www.mercadopago.cl/developers/es/prompt-library/end-to-end-integration-of-checkout-pro). Fable debe revisar esa documentación al implementar, porque los menús del panel de Mercado Pago cambian con el tiempo.

---

## Parte 1 — Lo que hace la dueña (una sola vez)

Nunca pegues claves en el chat. Escríbelas tú en el archivo `.env.local` de la carpeta del proyecto. Fable solo comprobará que están puestas.

### Paso 1. Crear la aplicación (15 min)
1. Entra con tu cuenta de Mercado Pago a **https://www.mercadopago.cl/developers** → **Tus integraciones** → **Crear aplicación**.
2. Nombre: `Landings` (o el que quieras). Tipo de pago: **pagos online**. Producto: **Checkout Pro**.
3. Al crearla verás las **credenciales de prueba**. Copia el **Access Token de prueba** y escríbelo en `.env.local`:
   ```
   MP_ACCESS_TOKEN=TEST-...
   ```
   (La *Public Key* no hace falta para Checkout Pro con redirección.)

### Paso 2. Cuentas de prueba (10 min)
1. En tu aplicación → **Cuentas de prueba** → crea dos: un **vendedor** y un **comprador**, ambos de Chile.
2. Guarda su usuario y contraseña en un lugar seguro (no en el chat). Con el comprador de prueba se hacen las compras de ensayo, con las tarjetas de prueba que muestra la documentación.

### Paso 3. Webhook (5 min, cuando la API esté en línea)
1. En tu aplicación → **Webhooks** → **Configurar notificaciones**.
2. URL: `https://api.<tu-dominio>/api/webhooks/mercadopago`. Fable te dará la dirección exacta cuando la API esté publicada.
3. Evento: marca **Pagos**.
4. Guarda. Revela la **clave secreta** y escríbela en `.env.local`:
   ```
   MP_WEBHOOK_SECRET=...
   ```

### Paso 4. Pasar a producción (cuando todo funcione en prueba)
1. En tu aplicación → **Credenciales de producción** → **Activar**.
2. Te pedirá el **rubro** (por ejemplo "Educación / Cursos y contenido digital") y el **sitio web**: la URL de la landing con candado HTTPS, como `https://temple.<tu-dominio>`. El sitio debe estar publicado y con SSL.
3. Acepta los términos y el captcha. Copia el **Access Token de producción** y reemplaza el de prueba en `.env.local` del servidor en línea (en la aplicación de Hostinger, en sus variables de entorno).
4. Configura también el webhook en producción, si el panel lo separa por modo.

### Lo que conviene tener listo
- La cuenta de Mercado Pago a tu nombre (o de tu empresa) **verificada**, con la cuenta bancaria para retirar.
- Revisa en tu cuenta la **comisión** y el **plazo de liberación del dinero** que elijas (inmediato o a X días), porque cambia la comisión.
- El **dominio** con el subdominio `api.` y `temple.` creados y con SSL (Hostinger lo hace gratis).
- La landing con **términos, privacidad y garantía** visibles: Mercado Pago los revisa.

---

## Parte 2 — Especificación técnica para Fable

### Estado de la integración (15-11-2026)

Hecho y probado contra un Mercado Pago simulado (`npm run test:pago`) y con pruebas unitarias (`npm test`):
- `api/pasarelas/mercadopago.mjs`: crear la preferencia, validar la firma, consultar y devolver pagos. `api/pasarelas/index.mjs`: registro de pasarelas y la decisión de estado (`decide`).
- `api/handlers.mjs`: checkout idempotente, `POST /api/webhooks/mercadopago`, confirmación sin aviso al consultar `/api/order`, reembolso real desde el panel.
- Variables nuevas: `LANDING_ORIGINS` (landings propias, para la vuelta del pago) y `MP_STATEMENT_DESCRIPTOR` (opcional). Lista completa en `.env.example`.

Falta: probar con credenciales de prueba reales de Mercado Pago (pasos 1 y 2 de la dueña), el aviso llegando a la API en línea, el reembolso desde el botón del panel contra el sandbox y la compra real controlada.

Nota: las credenciales de prueba actuales de Mercado Pago también empiezan con `APP_USR-` (son las de un usuario vendedor de prueba). Comprobado en el sandbox (15-11-2026): con esas credenciales el pago llega con `live_mode = true`, así que `live_mode` no sirve para distinguir. Lo que separa prueba de real es el token (cada uno solo ve sus propios pagos) y `PAYMENTS_MODE` del servidor. Solo se rechaza el caso inverso: un pago con `live_mode = false` en un servidor en modo real.

**Reembolso por API en el sandbox (15-11-2026):** con las credenciales de prueba, `POST /v1/payments/{id}/refunds` responde `401 Unauthorized use of live credentials` (cause code 7), aunque crear la preferencia y leer el pago sí funcionan. El token es de un usuario con etiqueta `test_user`. No se pudo probar el reembolso por API contra Mercado Pago real: queda para la compra real controlada, con las credenciales de producción activadas. Mientras tanto, el botón del panel acepta un reembolso hecho directo en la cuenta de Mercado Pago: consulta el pago y, si ya está devuelto, marca la orden y corta el acceso.

Otros dos aprendizajes del sandbox:
- En modo de prueba no se envía `payer.email`: si el correo es de una cuenta real, Mercado Pago rechaza con "No puedes pagar con un e-mail corporativo de Mercado Libre".
- Al pagar como invitado en el sandbox hay que usar un correo que no tenga cuenta real (por ejemplo `test_user_...@testuser.com`).

### Variables de entorno
`MP_ACCESS_TOKEN` (TEST-… o APP_USR-…), `MP_WEBHOOK_SECRET`, `SITE_URL`/URL pública de la landing, `API_PUBLIC_URL` (https). Valídalas al arrancar en modo live. Nunca las envíes al navegador.

### Crear el pago (al hacer checkout con `gateway = mercadopago`)
`POST https://api.mercadopago.com/checkout/preferences` con `Authorization: Bearer ${MP_ACCESS_TOKEN}` y un `X-Idempotency-Key` igual al código de la orden.

Datos que se envían:
- `items`: una línea por ítem cobrado (principal + adicionales elegidos), con `title`, `quantity: 1`, `unit_price` (CLP entero, **calculado en el servidor** como hoy), `currency_id: "CLP"`.
- `payer: { email, name }`.
- `external_reference`: código de la orden (`access_code`).
- `notification_url: ${API_PUBLIC_URL}/api/webhooks/mercadopago?source_news=webhooks`. El parámetro `source_news=webhooks` hace que la notificación llegue firmada. Además debe ser HTTPS, nunca localhost.
- `back_urls`: `success`, `pending` y `failure`, que apuntan a `gracias.html?o=<código>` de la landing (URL pública). Agrega `auto_return: "approved"`.
- `statement_descriptor`: nombre corto de la marca. `expiration_date_to`: unas 48 h.
- `metadata`: `{ order_id, slug }`.

Guarda en la orden el `preference_id` y redirige al `init_point`. Las cuentas de prueba usan el mismo `init_point`; el modo lo define el token.

### Recibir el aviso (`POST /api/webhooks/mercadopago`)
1. **Validar la firma**:
   - Del header `x-signature` saca `ts` y `v1`. Toma también el header `x-request-id` y el `data.id` del query string (en minúsculas si es alfanumérico).
   - Arma el manifiesto `id:${dataId};request-id:${xRequestId};ts:${ts};`.
   - Calcula HMAC-SHA256 con `MP_WEBHOOK_SECRET` y compáralo con `v1` usando `timingSafeEqual`.
   - Si no coincide, responde 401. Rechaza también un `ts` muy antiguo.
2. Responde **200 rápido** y procesa después: Mercado Pago reintenta si no recibe 200.
3. Consulta el pago: `GET https://api.mercadopago.com/v1/payments/${dataId}`. Nunca confíes en el cuerpo de la notificación.
4. Verifica:
   - que `external_reference` corresponda a la orden;
   - que `transaction_amount` sea igual al total de la orden;
   - que `currency_id` sea `CLP`;
   - que `live_mode` coincida con el modo del servidor.
5. Según `status`:
   - `approved` → `markPaid`, **idempotente** con una transición atómica desde un estado permitido; un pago ya procesado no reenvía el correo.
   - `pending` / `in_process` → la orden queda pendiente.
   - `rejected` / `cancelled` → orden fallida.
   - `refunded` / `charged_back` → reembolsada: revoca el acceso y registra el evento.
6. Guarda `gateway_payment_id`, el estado y el cuerpo crudo (sin datos de tarjeta) en `order_events`.

### Respaldo sin webhook
Cuando el comprador vuelve a `gracias.html`, Mercado Pago agrega `payment_id` y `status` a la URL. La API puede consultar ese `payment_id` (paso 3 y 4) para confirmar al instante. Sirve en desarrollo local, donde el webhook no puede llegar a localhost.

Para probar el webhook en local, usa un túnel liviano (por ejemplo `cloudflared tunnel --url http://localhost:4321`) **solo durante las pruebas**. El servidor local escucha en 127.0.0.1, pero el túnel lo expone: no dejes el túnel abierto.

### Reembolso desde el panel
`POST https://api.mercadopago.com/v1/payments/${paymentId}/refunds` (total) con `X-Idempotency-Key`. Después llega el webhook `refunded`, que corta el acceso. El botón del panel pide confirmación y muestra el monto.

### Pruebas obligatorias (sandbox con comprador de prueba)
- Pago aprobado (con y sin adicionales): correo de acceso, descarga y venta en "Datos reales" del entorno de prueba.
- Pago rechazado y pago pendiente.
- Webhook repetido dos veces: una sola orden pagada y un solo correo.
- Firma inválida: responde 401 y no cambia nada.
- Monto alterado (la orden dice X y el pago dice Y): no se marca como pagada y queda una alerta.
- Reembolso desde el panel: dinero devuelto en el sandbox y acceso cortado.
- Al final, **una compra real** de bajo monto, con un producto de prueba a $500 o similar, y su reembolso.
