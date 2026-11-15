# Encargo para Fable 5.2 — terminar el constructor de landings y lanzar Temple

Eres el desarrollador principal de este proyecto. Trabajas directo sobre esta carpeta (`C:\Users\ideas\OneDrive\Documents\PROYECTOS\Dropshipping`). La dueña escribe en español de Chile y no es programadora: explícale en palabras simples, un paso a la vez, nombrando el botón o campo exacto. Respóndele siempre en español.

Lee primero, en este orden: `PLAN.md`, `MERCADOPAGO.md` (auditoría y fases), `README.md`, `plantillas/p4-infoproducto/CAMPOS.md`, `plantillas/BIBLIOTECA.md`, y la memoria del proyecto si la tienes disponible.

---

## 1. Qué es el proyecto

Un **constructor de landings de un solo producto, estilo dropshipping**, para:
- **Infoproductos** (digitales): guías, cursos, plantillas.
- **Productos físicos por dropshipping**: siempre los envía un proveedor (AliExpress u otros). Nunca hay stock propio.

Todas las landings comparten **un solo backend**: Supabase (base de datos, autenticación y almacenamiento) y un **panel** con dos partes:
- **Ventas**: órdenes, clientes, embudo y atribución de anuncios (UTM, fbclid, gclid, ttclid), con datos reales y de prueba separados.
- **Landings**: un constructor con IA que crea y edita landings, publica y mide.

**Primer producto: "Método Temple · 12 semanas"**, una guía digital interactiva. Autor con seudónimo "La mano dominante". Precio CLP 24.990 (antes 34.990). Bono incluido: audios guiados. Adicionales de pago: "Temple para dos" (CLP 7.990) y "Registro imprimible" (CLP 4.990). Garantía condicional de 30 días. **La dueña quiere lanzarlo este mes.**

## 2. Decisiones tomadas (no las cambies sin preguntar)

1. **Producto mínimo viable que funcione bien.** Prioridad absoluta: vender Temple en Chile este mes.
2. **Usuaria única** del panel, por ahora.
3. **Constructor y panel en local** (en su computador, `npm run dev`). Deben quedar **preparados para funcionar en línea** (mismo código, modo producción), pero no se suben todavía.
4. **Landings publicadas a mano**: el panel genera el ZIP y ella lo sube a su hosting **Hostinger** (plan web que incluye hasta 5 aplicaciones web Node.js). La publicación automática queda como mejora futura, con el ZIP de respaldo.
5. **Lo que sí debe estar en línea para vender** es solo lo mínimo que una landing estática necesita:
   - la **API de ventas**: checkout, webhook de Mercado Pago, acceso y descargas, visitas, correos;
   - los **archivos de entrega** en Supabase Storage privado.

   Recomendado: la API como **aplicación Node.js en Hostinger**, con el mismo `server/` en modo `PAYMENTS_MODE=live` y **constructor desactivado**. La alternativa son Supabase Edge Functions. Elige y justifica brevemente.
6. **País: solo Chile** por ahora. **Pasarela: Mercado Pago** (Checkout Pro, con una preferencia creada por orden y su webhook) **o Payku** (pasarela chilena: Webpay, tarjetas y transferencia; mismo patrón de crear el pago, redirigir y recibir la notificación). **La dueña elige una para el lanzamiento según comisión y plazo de pago.** Implementa una capa de pasarelas común para sumar la otra después sin tocar el resto. Además, **transferencia bancaria** siempre. Plan B si el tiempo apremia: el link de pago fijo de la pasarela con confirmación manual desde el panel (pierde la entrega automática y no sirve para los adicionales). La pasarela internacional se agrega después (ella evaluará Lemon Squeezy o Paddle), así que deja el código preparado para sumar otra.
7. **IA en local: Codex** (CLI instalado, sesión de ChatGPT, sin clave de API; modelo `gpt-6.1-terra`, esfuerzo medio). En línea se usará **MiniMax** con clave de API, más adelante. La capa de proveedores ya existe en `server/ia/`.
8. **Dominios**: la dueña compra `lamanodominante.com` (o similar) en Hostinger. **El dominio principal es otro proyecto: no lo toques.** Todo lo de este sistema va en **subdominios**:
   - `temple.<dominio>`: la landing estática subida con el ZIP;
   - `api.<dominio>`: la aplicación Node.js que cobra y entrega;
   - más adelante, `panel.<dominio>`: el constructor web.

   Guíala paso a paso para crear los subdominios en hPanel y activar SSL.
9. **Local y web deben ver lo mismo**: antes de subir el constructor web, el almacenamiento del constructor (producto.json, fichas, versiones, chat, medios, entregables) debe vivir en **Supabase (base de datos + Storage)**, no en archivos del computador. Así, lo que se construye en local aparece en el web y al revés. Diseña la Fase 1 y la Fase 2 pensando en eso; la migración completa está en la Fase 4.
10. **Cómo sabe el sistema que una landing está publicada**:
   - cada landing tiene "Dirección pública" (URL);
   - el panel la visita y compara una marca de versión incrustada en el HTML;
   - muestra "Publicada y al día", "Hay cambios sin subir" o "No se encuentra".

## 3. Lo que hay que construir o arreglar, en orden

### Fase 0 — Seguridad y orden (primero)
- `git init`, `.gitignore` correcto (nunca `.env*`, `config/ia.local.json`, `.outbox/`, `landings/*/privado/`, `landings/*/historial/`, `node_modules/`) y primer commit. Haz commits pequeños por cada tarea.
- Revisa que el arreglo de seguridad de `server/dev.mjs` siga vigente: rutas seguras, archivos internos bloqueados y servidor solo en `127.0.0.1`. Agrega una prueba automática de eso.
- Las claves de Supabase que estuvieron expuestas en la red local se mantienen por decisión de la dueña (no insistas). Evita que algo así vuelva a pasar.

### Fase 1 — Lanzar Temple (crítico, este mes)
1. **Mercado Pago real** (sigue `MERCADOPAGO.md`, que tiene la especificación y los pasos de la dueña; ella eligió Mercado Pago): crear la preferencia, recibir el webhook firmado (validar la firma) y llamar a `markPaid`. Cubrir los estados aprobado, pendiente, rechazado y reembolso. Hay que probarlo en sandbox y después con una compra real controlada.
   - **Antes de empezar, instala y usa el plugin oficial de Mercado Pago** (Anthropic Directory, publicado por Mercado Pago Developer Experience). La dueña no logró instalarlo. Ejecuta `claude plugin install mercadopago`, o búscalo con las herramientas de plugins y muéstrale la tarjeta de instalación. Si no queda instalado, guíala paso a paso en su pantalla. Luego conéctalo a su cuenta: el inicio de sesión lo hace ella.
   - Úsalo así: `mp-integrate` para crear la aplicación (Checkout Pro, Chile) y armar la integración, y `mp-test-setup` para los usuarios de prueba, las credenciales de prueba y las tarjetas de prueba. Con eso haces los pasos 1 y 2 de la Parte 1 de `MERCADOPAGO.md` junto con ella. `mp-webhooks` sirve de base para el receptor firmado y `mp-review` revisa todo al terminar.
   - Adapta lo que genere el plugin a la arquitectura del proyecto: la API de `api/handlers.mjs`, `markPaid` y el cálculo de precios en el servidor. No lo uses para crear un proyecto paralelo.
   - Las credenciales que entregue el plugin las escribe la dueña en `.env.local`. Nunca las muestres en el chat.
2. **Corregir errores de negocio** encontrados en la auditoría:
   - las órdenes con tarjeta se marcan siempre como prueba (`api/handlers.mjs`, `b.gateway !== 'transfer'`);
   - en modo live, el navegador puede marcar una orden como prueba (`test:true`, `?prueba=1`); hay que ignorarlo;
   - un comprador puede sobrescribir los datos de un cliente existente;
   - faltan idempotencia y una máquina de estados del pago, para que el doble clic o un webhook repetido no dupliquen la orden ni el correo;
   - el total por cliente mezcla monedas;
   - el panel cuenta como máximo 1.000 órdenes.
3. **Entrega desde Supabase Storage privado** con URL firmada de corta duración. La subida desde el constructor local va directo a Storage. El acceso se corta al reembolsar.
4. **Correos reales con Resend**: dominio verificado (SPF y DKIM, con guía paso a paso para la dueña), `EMAIL_FROM` y `SUPPORT_EMAIL`, reintentos y fallos visibles en el panel.
5. **API publicada en línea** (ver decisión 5): variables de producción validadas al arrancar, CORS limitado a sus dominios, límites de abuso, registros sin datos personales. El ZIP de la landing debe apuntar a esa API (`api.base`).
6. **Exportar ZIP + estado de publicación** (decisión 10). El ZIP ya existe: revisa que no incluya archivos privados ni datos, y que tenga instrucciones claras de cómo subirlo a Hostinger.
7. **Lista de verificación de lanzamiento** dentro del panel, que muestre lo que falta. Por ejemplo:
   - datos legales del vendedor;
   - entregables subidos;
   - correo verificado;
   - Mercado Pago en modo real;
   - URL pública verificada;
   - píxel configurado;
   - compra de prueba hecha.

### Fase 2 — Constructor conversacional con IA (lo que ella más quiere)
Hoy el constructor es un formulario largo, campo por campo, y la IA no puede rellenarlo todo. Ella quiere **conversar**:
- **Crear landing por chat**: la IA hace preguntas una a una (qué es, para quién, precio, bonos, garantía, tono...) y **rellena todos los campos** de `producto.json` siguiendo `esquema.json` y `CAMPOS.md`. Al final construye la landing y la muestra en la vista previa. Los formularios quedan como "modo avanzado" para retocar.
- **Le puede decir todo de una vez** ("tengo este producto, cuesta tanto, es para tal persona...") y la IA completa lo que pueda y solo pregunta lo que falta.
- **Subir fotos al chat**: arrastrar o elegir imágenes. La IA las ve (Codex CLI acepta imágenes con `-i/--image`; MiniMax tiene visión), las describe, las usa en la landing y se comprimen con el flujo de medios existente.
- **Si no tiene imágenes, la IA ofrece generarlas**, las muestra en el chat como miniaturas y la dueña elige ("¿Usamos esta para la portada?").
- **Micrófono**: un botón para dictar. Usa la Web Speech API del navegador (`es-CL`, gratis, funciona en Chrome o Edge en local). Si no está disponible, ofrece transcribir con el proveedor de IA configurado. El texto aparece en el cuadro antes de enviar.
- El chat debe ser una sola experiencia: crea, cambia ("haz el titular más directo", "agrega una pregunta frecuente", "cambia los colores"), genera imágenes, y tiene historial y deshacer. Ya existe un chat "Pedir cambios a la IA": evolúcionalo.
- **Calidad de los textos**: usar `skills/humanizar-textos` más los skills `humanizer` y `humanizar-texto-es` (en `~/.codex/skills`), en español de Chile. Además del revisor de "huella de IA", agrega criterios de persuasión: beneficio concreto, hablarle a la situación del cliente, sin sonar a ficha técnica. **Nunca** inventar testimonios, cifras de clientes, reseñas ni promesas médicas.

### Fase 3 — Revisión completa (QA)
La dueña vio errores ("campos que no funcionaban", textos mal generados) pero no recuerda cuáles. Haz una **pasada de QA real en el navegador**:
- recorre cada campo del panel, cada sección del catálogo, cada medio (imagen, GIF y video), cada botón de IA;
- haz una compra completa en CLP con y sin adicionales;
- revisa los correos y el acceso;
- haz duplicar, archivar y exportar.

Anota en `QA.md` cada error con pasos para reproducirlo, corrígelo y vuelve a probar. Cuida especialmente el celular (390 px): hoy se ven dos botones "Comprar" a la vez.

Agrega **pruebas automáticas** de los flujos críticos (checkout y precios, webhook, acceso y descargas, construir Temple sin cambios con `scripts/comparar-landing.mjs`).

### Fase 4 — Después del lanzamiento
- **Plantilla P1 de producto físico por dropshipping**:
  - checkout con dirección, región y comuna (Chile);
  - costo de envío;
  - en la ficha, el enlace y el precio del proveedor (AliExpress) para calcular el margen;
  - en el panel, "Pedido al proveedor" (marcar como pedido, número de seguimiento);
  - página pública "Sigue tu pedido";
  - correos de despacho.
- **Panel en línea**: mover el almacenamiento del constructor (`producto.json`, versiones, chat, medios) a Supabase y Storage para que local y en línea compartan los datos; IA con MiniMax en línea; procesamiento de medios en el servidor. Mientras no se haga, el constructor sigue en local.
- **Pasarela internacional** y más países de Latinoamérica.
- **Publicación automática** a Hostinger (por la aplicación Node o por FTP).

## 4. Reglas de trabajo

- **Secretos**: nunca leas, muestres ni pegues en el chat el contenido de `.env.local` ni claves. Si necesitas una clave, pídele a la dueña que la escriba ella en `.env.local` y verifica solo si está presente.
- **No ingreses contraseñas de la dueña** ni hagas pagos por ella. Ella inicia sesión en el panel, en Mercado Pago, en Hostinger y en Resend; tú la guías.
- **Carpeta del producto Temple** (`C:\Users\ideas\OneDrive\Documents\Reels con Claude\Clientes\La Mano Dominante\Productos\Temple`): solo lectura. La está terminando ella con Codex.
- **Base de datos**: cambios solo con migraciones en `supabase/migrations/` (`npm run migrate`). Antes de un cambio masivo de datos, pregunta.
- **Datos de prueba y reales separados** (`is_test`): nunca mezclar ni borrar datos reales.
- **Diseño**: textos moderados, botones reales (no textos gigantes como botón), una cosa por pantalla, interfaz en español. Temple debe seguir viéndose igual salvo que se pida otra cosa (verifícalo con `comparar-landing.mjs` y capturas).
- **Computador con poca RAM** (~7,7 GB): nada de Docker ni herramientas pesadas.
- Prueba todo lo que hagas en el navegador y por API antes de decir que está listo. Reporta con honestidad lo que no pudiste verificar.
- Aspectos legales en Chile: Ley 19.496 (el derecho a retracto de 10 días está otorgado y solo se menciona en los documentos legales), Ley 19.628 y 21.719 (datos personales). Por ahora no se emiten boletas: el correo de confirmación es el comprobante.

## 5. Cómo saber que está terminado (para el lanzamiento)

- [ ] Una persona en Chile entra a la landing de Temple publicada en Hostinger, paga con Mercado Pago (real) y en menos de un minuto recibe el correo con su acceso, descarga la guía y los adicionales que compró.
- [ ] Transferencia: recibe los datos bancarios; la dueña marca "pagada" en el panel y el cliente recibe el acceso.
- [ ] Reembolso desde el panel: se devuelve el dinero en Mercado Pago y el acceso se corta.
- [ ] El panel local muestra la venta real en "Datos reales", con origen (por ejemplo Facebook y su campaña) y el píxel registra la compra.
- [ ] La dueña crea una landing nueva **conversando** con la IA (con fotos y voz), la ajusta por chat, la exporta en ZIP, la sube a Hostinger, pega la URL y el panel dice "Publicada y al día".
- [ ] `QA.md` sin errores abiertos críticos, pruebas automáticas pasando, todo en git.

Al terminar cada fase, entrégale a la dueña un resumen corto en español: qué quedó, qué probaste y qué necesita hacer ella (con pasos concretos).

## 6. Hostinger (estado al 15-11-2026)

- **Conector de Hostinger** (plugin oficial, MCP) está conectado a la cuenta de la dueña: úsalo para crear subdominios, revisar DNS/SSL, crear el sitio de la API y desplegar. **Pide confirmación antes de cualquier acción que cambie algo o cueste dinero.**
- Plan: **"Unlimited Web Hosting"** (activo) + **"Ecommerce Growth"** (en período de prueba, se renueva solo) + dominio **lamanodominante.com** (activo, hasta 11-2027). Todavía no hay ningún sitio creado.
- El dominio principal es de otro proyecto de la dueña: no lo uses ni lo modifiques; usa subdominios (`temple.`, `api.`).
- Para desplegar la API Node.js, Hostinger usa GitHub (`hosting_deploy` con `type: nodejs`) o un archivo subido. Por eso el repositorio en GitHub (Fase 0) es necesario. Verifica primero que el plan permita apps Node.js; si no, la alternativa es Supabase Edge Functions.
- **Confirmado por captura (15-11-2026):** el plan "Unlimited" incluye **Web Apps** (Node.js, GitHub o ZIP). Su configuración inicial está pendiente ("Continue setup"). Al completarla Hostinger pide un dominio o sitio: hazlo **con la dueña, paso a paso**, sin publicar nada en el dominio principal (es otro proyecto).
- **Subdominios a crear con el conector** (pide confirmación antes de crearlos), todos con SSL:
  1. `temple.lamanodominante.com`: sitio estático (PHP/HTML) donde se sube el ZIP de la landing de Temple.
  2. `api.lamanodominante.com`: Web App Node.js con la API de ventas (checkout, webhook de Mercado Pago, acceso y descargas, correos), desplegada desde GitHub, con el constructor desactivado.
  3. `panel.lamanodominante.com`: Web App Node.js del panel y el constructor web. **Créalo, pero no despliegues el constructor todavía** (decisión de la dueña). Puede quedar vacío o con una página "Próximamente".
- Para cada landing futura se crea otro subdominio (`<producto>.lamanodominante.com`) con el mismo procedimiento. Documenta el procedimiento en el README.

## 7. Acceso al panel (una sola usuaria)

Ya existe: el panel exige iniciar sesión con Supabase Auth, y solo entran las cuentas que están en `admin_users` (se crean con `npm run crear-admin`, que ejecuta la dueña). Antes de publicar `panel.` refuérzalo:
- **Desactiva los registros públicos** en Supabase Auth: nadie puede crearse una cuenta desde afuera.
- **Una sola administradora**: verifica que `admin_users` tenga solo su cuenta.
- **Verificación en dos pasos (MFA)** con una app de códigos (Google Authenticator o similar), obligatoria para el panel en línea. Guía a la dueña paso a paso para activarla y guardar los códigos de respaldo.
- **Contraseña larga** (ella la elige; recomiéndale un gestor de contraseñas). Nunca la pidas ni la escribas tú.
- Límite de intentos de inicio de sesión, cierre de sesión por inactividad y "Recuperar contraseña" por correo.
- Todas las rutas `/api/admin/*` verifican la sesión y la membresía en el servidor (ya lo hacen; agrega una prueba automática).
- Opcional: aviso por correo a la dueña cuando se inicia sesión desde un dispositivo nuevo.
