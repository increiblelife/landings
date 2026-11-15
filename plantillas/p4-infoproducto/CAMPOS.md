# Campos de P4 infoproducto

Documento generado desde `esquema.json`. Cada sección lleva `tipo` y `activa`; los medios son rutas relativas o objetos `{tipo, ruta, alt, poster, controles}`. En las listas que indican título o texto, completa al menos uno de ambos.


## masthead (`masthead`)

Agrega una sección de masthead. Posición fija.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## hero (`hero`)

Agrega una sección de hero.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## pains (`pains`)

Agrega una sección de pains.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## pasos (`pasos`)

Agrega una sección de pasos.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## bloque propio (`bloque-propio`)

Agrega una sección de bloque propio.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## fases rutas (`fases-rutas`)

Agrega una sección de fases rutas.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## galeria (`galeria`)

Agrega una sección de galeria.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## capitulos (`capitulos`)

Agrega una sección de capitulos.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## para quien (`para-quien`)

Agrega una sección de para quien.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## oferta (`oferta`)

Agrega una sección de oferta.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## autor (`autor`)

Agrega una sección de autor.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## garantia (`garantia`)

Agrega una sección de garantia.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## faq (`faq`)

Agrega una sección de faq.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## cierre (`cierre`)

Agrega una sección de cierre.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## footer (`footer`)

Agrega una sección de footer. Posición fija.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## barra fija (`barra-fija`)

Agrega una sección de barra fija. Posición fija.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## checkout (`checkout`)

Agrega una sección de checkout. Posición fija.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## Video de demostración (`video`)

Agrega una sección de Video de demostración.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## Texto e imagen (`texto-imagen`)

Agrega una sección de Texto e imagen.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## Comparación (`comparacion`)

Agrega una sección de Comparación.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## Tabla (`tabla`)

Agrega una sección de Tabla.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## Llamada a la acción (`llamada`)

Agrega una sección de Llamada a la acción.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## Testimonios (`testimonios`)

Agrega una sección de Testimonios.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## Imagen completa (`imagen-completa`)

Agrega una sección de Imagen completa.

| Campo | Etiqueta | Control | Obligatorio | Largo recomendado | Inicial |
|---|---|---|---|---|---|

## Medidor del bloque propio

Los campos `min`, `max`, `step` y `valorInicial` definen la escala. `tramos` es una lista de objetos con `desde`, `hasta` y `texto`; cada valor alcanzable debe pertenecer a un único tramo. `zonaDestacada` contiene `desde` y `hasta`. En `coloresMedidor`, `pista`, `relleno`, `aguja` y `zona` admiten colores hexadecimales (por ejemplo, #D4874A); vacíos usan los tokens de la paleta.

La imagen o video opcional de la página de agradecimiento se configura en `paginas.gracias.imagen`. Si está vacío, no se muestra ningún medio.


### Páginas legales y posteriores a la compra

`legales.terminos`, `legales.privacidad` y `legales.garantia` contienen `titulo`, `actualizado` y `secciones` (cada una con `titulo` y `texto`). El texto admite HTML para conservar listas y tablas. Variables: `{{vendedor.nombre}}`, `{{vendedor.rut}}`, `{{vendedor.domicilio}}`, `{{vendedor.correo}}`, `{{producto.nombre}}`, `{{garantia.dias}}` y `{{fecha}}`. Los valores pendientes se destacan en amarillo.

`paginas.gracias`, `paginas.acceso` y `paginas.pagoDemo` guardan los textos de cada estado. En mensajes de compra se pueden usar `{{nombre}}`, `{{correo}}` y `{{total}}`. Las vistas de prueba con `?vista=...` solo funcionan en localhost.

## Al compartir y buscadores

`meta.title` y `meta.description` definen el título y la descripción de la página. `meta.og.title` y `meta.og.description` son opcionales y reemplazan esos textos al compartir. `meta.og.imagen` acepta un medio de imagen (recomendado 1200 × 630); si está vacío se usa la portada. `meta.favicon` acepta una imagen cuadrada; si está vacío se genera una inicial con los colores de marca. La dirección pública de la ficha permite generar la URL absoluta de la imagen.
# Entrega y correos

`entrega.principal` y `bonos[].entrega` son listas de objetos con `id` único en la landing, `nombre`, `tipo` (`archivo` o `enlace`), `ruta` para archivos privados o `url` HTTP(S) para enlaces y `descripcion` opcional. Las rutas de archivo las genera el panel dentro de `privado/`; no son URL públicas. La selección se determina por los identificadores guardados en `orders.items`.

`paginas.acceso.compraTitulo`, `descargar` y `abrir` controlan los textos de la lista de compra y sus botones. Los mensajes existentes de acceso inválido y pendiente se conservan.

`correos.acceso`, `correos.transferencia` y `correos.confirmacion` tienen `asunto`, `titulo`, `texto`, `boton` y `pie`. Se admiten `{{nombre}}`, `{{producto}}`, `{{orden}}`, `{{total}}`, `{{enlace}}`, `{{banco}}` y `{{soporte}}`. El resumen de artículos se agrega automáticamente. Los campos admiten texto plano y saltos de línea.

## Seguimiento y API publicada

- `seguimiento.meta`: `pixelId` (solo dígitos) y `activo` (booleano).
- `seguimiento.google`: `id` (G-… o AW-…), `conversionLabel` opcional y `activo`.
- `seguimiento.tiktok`: `pixelId` alfanumérico y `activo`. Los píxeles válidos y activos registran visita, oferta, checkout y compra pagada. No se envían datos personales. La política de privacidad incorpora una línea cuando están activos.
- `api.base`: origen o URL base HTTP(S) de la API publicada; vacío mantiene rutas relativas. La API debe aceptar CORS desde el dominio de la landing.
