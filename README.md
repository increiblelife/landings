# Landings + sistema central de ventas

Landings de un solo producto (digitales o físicos) conectadas a una base de datos Supabase común,
con checkout, registro de ventas, origen de cada venta (anuncio) y panel de administración.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Levanta todo en local: landing en http://localhost:4321/ y panel en http://localhost:4321/panel/ |
| `npm run migrate` | Aplica en Supabase las migraciones pendientes de `supabase/migrations/` |
| `npm run crear-admin` | Crea o actualiza un usuario administrador del panel (pide correo y contraseña) |
| `npm run ventas` | Muestra las últimas 5 órdenes y el embudo en la terminal |
| `npm run check` | Comprueba que las claves de `.env.local` funcionan (sin mostrarlas) |

## Crear una landing nueva

1. Ejecuta `npm run nueva-landing -- mi-producto` (P4 es la plantilla predeterminada).
2. Edita `landings/mi-producto/producto.json`, agrega sus archivos dentro de `img/` y ajusta las secciones.
3. Ejecuta `npm run construir -- mi-producto`. Se genera `index.html` y `legal/`.
4. En local puedes verla en `http://localhost:4321/l/mi-producto/`.

Las secciones aparecen en el orden de `secciones`; usa `activa: false` para ocultar una y `bloquePropio`
para enlazar un parcial exclusivo del producto. Los textos legales que faltan se muestran resaltados.
Para cargar el producto en Supabase, `node --env-file=.env.local scripts/seed-metodo-temple.mjs mi-producto`
lee los datos del JSON; ese comando sí escribe en la base de datos.

## Estructura

- `landings/<producto>/` — cada landing: `index.html`, `styles.css`, `app.js`, imágenes en `img/`,
  y las páginas `pago-demo.html`, `gracias.html`, `acceso.html`.
- `api/handlers.mjs` — la API (checkout, pago, estado de orden, visitas, acceso, latido). Escrita con
  Request/Response estándar para moverla a Supabase Edge Functions al publicar.
- `server/dev.mjs` — servidor local que sirve las landings, el panel y la API.
- `panel/` — panel de ventas (login con Supabase Auth).
- `supabase/migrations/` — estructura de la base de datos, en orden.
- `plantillas/BIBLIOTECA.md` — biblioteca de secciones y plantillas P1–P4.
- `scripts/` — utilidades (migraciones, carga de productos, administrador, verificaciones).

## Pagos

Por ahora todo pasa por la **página de pago de demostración** (`pago-demo.html`), que simula el aviso
de la pasarela. Pendiente: conectar Mercado Pago (Chile) y la pasarela internacional, y poner
`PAYMENTS_MODE=live` en producción para desactivar el modo demo.

## Correos

`api/email.mjs` envía con Resend (`RESEND_API_KEY`, `EMAIL_FROM`, `SUPPORT_EMAIL` en `.env.local`).
Sin clave, cada correo se guarda en `.outbox/` y se ve en http://localhost:4321/_correos/.

| Cuándo | Correo |
|---|---|
| Se confirma el pago de un producto digital | Acceso a la guía (botón con su enlace personal) |
| Se confirma el pago de un producto físico | Confirmación de compra |
| El cliente elige transferencia | Datos bancarios (`BANK_*` en `.env.local`) y número de orden |
| Desde el panel | "Marcar como pagada y enviar acceso" y "Reenviar correo" |

Cada envío (o falla) queda en el historial de la orden.

## Imágenes

Generadas con Codex local (prompts en `landings/metodo-temple/img/PROMPTS.md`); originales en
`img/originales/`, versiones optimizadas `.jpg` junto a la página.

## Asistente de landings

En el servidor local abre el panel con una cuenta administradora. En «Mis landings» crea una ficha, guarda los precios (USD en centavos), sube imágenes y pulsa «Escribir textos con Codex». El trabajo continúa en segundo plano; después puedes editar las secciones, construir y revisar la vista previa. «Registrar producto en la base de datos» crea o actualiza el producto en Supabase. Revisa la ficha, los textos y los datos legales antes de publicarlo.

El asistente solo está disponible en `server/dev.mjs` y se desactiva con `PAYMENTS_MODE=live`. Configura `CODEX_PATH` si no se detecta Codex; `CODEX_MODEL` y `CODEX_EFFORT` son opcionales. `BUILDER_FAKE=1` usa el ejemplo sin invocar Codex. Para pruebas locales sin credenciales, `createBuilderHandler` de `server/builder.mjs` acepta una función de autenticación inyectada; el servidor siempre usa la comprobación real de administrador. No expongas el servidor local a Internet.
# Datos de prueba

Aplica primero la migración `0004_datos_prueba.sql`. Luego ejecuta `npm run demo:cargar` para crear los datos de demostración y `npm run demo:borrar -- --si` para eliminarlos. El borrado afecta únicamente a filas marcadas como prueba. Si los productos demo ya existen, bórralos antes de volver a cargar.

En el panel selecciona **Datos de prueba** o **Datos reales**; la selección se recuerda en el navegador. Para registrar una sesión de prueba en una landing, ábrela con `?prueba=1`; usa `?prueba=0` para volver al modo normal en esa sesión. Tras editar la plantilla, reconstruye las landings que la utilicen.
# Entrega digital y correos

En el panel, «Precios y bonos» permite agregar archivos privados y enlaces al producto principal y a cada bono. Guarda la ficha después de añadirlos. Los archivos se almacenan en `landings/<slug>/privado/` y el servidor local responde 404 a las rutas públicas que contienen `privado`. El acceso se valida con el token de una orden pagada; solo se muestran entregables de los artículos registrados en `orders.items`. Cada descarga autorizada registra un evento `download` con el identificador del entregable. Los enlaces externos se abren directamente y su propio proveedor controla cualquier acceso posterior.

En «Textos», «Correos al cliente» permite editar y previsualizar los tres mensajes. La prueba local se guarda siempre en `.outbox/` y se consulta en `/_correos/`. Los cambios se guardan con «Guardar textos».

Para producción queda pendiente trasladar los archivos a un bucket privado de Supabase Storage y hacer que una Edge Function valide el token, el estado de pago y los artículos comprados antes de generar una URL firmada de corta duración. También se deberá ofrecer a la función la configuración de cada landing desde un almacenamiento privado o una fuente confiable. La entrega privada actual funciona solo en el servidor local; no se han implementado Storage ni la firma de URL.

## Pruebas y control de versiones

- `npm test` corre las pruebas automáticas (carpeta `pruebas/`). Hoy cubren la seguridad del servidor local y que git no guarde claves.
- El proyecto está en git. Nunca se guardan: `.env*`, `config/ia.local.json`, `.outbox/`, `landings/*/privado/`, `landings/*/historial/` ni `node_modules/`.
- En un computador nuevo, activa el control previo a cada commit con `git config core.hooksPath .githooks`. Detiene el commit si aparece una clave.
- El servidor local solo escucha en este computador (`127.0.0.1`). Las reglas de qué archivos entrega están en `server/rutas.mjs`.

## Archivos que se entregan (Supabase Storage)

- Los archivos que recibe quien paga viven en el depósito privado `entregas` de Supabase. El constructor los sube ahí al cargarlos (máximo 50 MB por archivo) y deja una copia local en `landings/<slug>/privado/`.
- La descarga entrega un enlace firmado que vence en un minuto. Se pide de nuevo cada vez, así que una orden reembolsada deja de descargar.
- `npm run entregas:subir` sube los archivos de `privado/` que todavía no estén en Supabase.
- Pruebas de punta a punta contra la base de pruebas: `npm run test:pago` (Mercado Pago simulado) y `npm run test:entrega` (entrega digital).

## Crear una landing conversando

- En el panel, **Landings → Nueva landing** abre un chat. La IA pregunta una cosa a la vez: si es producto digital o físico, de qué se trata, nombre, para quién, precio, garantía, tono y colores. Se puede pedir "Sugiéreme" (nombres, precios) o responder "Decídelo tú".
- Acepta fotos (botón o arrastrar) y dictado por micrófono (Chrome o Edge).
- Para productos físicos (dropshipping) pregunta el costo, el enlace del proveedor y el envío, y calcula la ganancia por venta. El costo y el proveedor quedan en privado: no se envían a la IA ni aparecen en la landing.
- Al final la IA escribe los textos, arma la landing y, si se pidió, crea la imagen de portada. "Prefiero llenar el formulario" abre el modo anterior.
- Las landings cuyo slug empieza con `zz-` o `prueba-` nacen como datos de prueba.

## Modo prueba para revisar el panel

- `npm run qa` inicia el servidor local con una puerta de prueba. La clave queda en `.qa/token` y se entra con `/panel/?qa=<clave>`. Solo funciona en este computador y nunca en modo real.
- `npm run qa:borrar` elimina el usuario de prueba. Hazlo antes de poner el panel en línea.
- Los hallazgos de cada revisión se anotan en `QA.md`.

## Editar una landing conversando

- En **Landings**, el botón **Editar con la IA** abre un chat con la landing al lado (vista de escritorio o celular).
- La IA hace al instante lo simple: subir el producto final (botón o arrastrando el archivo), cambiar el precio (pide confirmación), el envío, agregar un enlace como producto, deshacer el último cambio y exportar el ZIP.
- Lo demás se lo pides con tus palabras ("haz el titular más directo", "agrega una pregunta frecuente", "crea la imagen de portada") y lo trabaja el modelo de IA en 1 a 3 minutos.
- Si la landing es digital y no tiene producto final, la IA lo pide al abrir.
- El botón **Formularios** abre el modo avanzado de antes.

## Publicar en línea (Hostinger)

Hay dos piezas en línea. El panel y el constructor siguen en el computador local.

**1. La API de ventas** (`api.lamanodominante.com`): aplicación Node.js desplegada desde la rama `main` con `npm start` (`server/prod.mjs`). Solo atiende checkout, aviso de Mercado Pago, estado de la orden, acceso, descargas y visitas. Variables de entorno, que se escriben en hPanel y nunca en el repositorio:

| Variable | Valor |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Los mismos de `.env.local` |
| `PAYMENTS_MODE` | `test` para probar en línea con credenciales de prueba; `live` para cobrar de verdad |
| `MP_ACCESS_TOKEN` | Access Token de Mercado Pago (de prueba o de producción, según el modo) |
| `MP_WEBHOOK_SECRET` | Clave secreta del webhook de Mercado Pago |
| `API_PUBLIC_URL` | `https://api.lamanodominante.com` |
| `LANDING_ORIGINS` | Landings que pueden comprar, separadas por coma: `https://temple.lamanodominante.com` |
| `RESEND_API_KEY`, `EMAIL_FROM`, `SUPPORT_EMAIL` | Correo: clave de Resend, remitente y correo de contacto |

El servidor no arranca si falta una variable obligatoria y dice cuál. El webhook de Mercado Pago apunta a `https://api.lamanodominante.com/api/webhooks/mercadopago`.

**2. Cada landing** (`<producto>.lamanodominante.com`): sitio estático desplegado desde su propia rama `web-<slug>`, que contiene solo los archivos públicos.

```
npm run construir -- <slug>
npm run publicar -- <slug>
```

`publicar` crea o actualiza la rama `web-<slug>` en GitHub y Hostinger la despliega sola. La primera vez hay que crear el sitio del subdominio en Hostinger y conectarlo a esa rama. En `producto.json` de la landing van `url` (dirección pública) y `api.base` (la API). En el computador local la landing usa siempre la API local.

Para subir el producto final sin pasar por el panel: `node --env-file=.env.local scripts/cargar-entregables.mjs` (el uso está al inicio del archivo). `npm run test:compra -- <slug>` hace una compra de prueba completa y descarga cada archivo.
