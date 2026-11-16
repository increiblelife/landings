# QA: errores encontrados y su estado

Revisión hecha en el navegador con el modo prueba (`npm run qa`) y con las pruebas automáticas. Se actualiza en cada pasada.

Estados: **Corregido** (arreglado y vuelto a probar) · **Abierto** (falta) · **Por verificar** (arreglado, sin prueba completa).

## Pasada del 15 y 16-11-2026

| # | Dónde | Problema | Cómo reproducir | Estado |
|---|---|---|---|---|
| 1 | Servidor local | Con nombres especiales de Windows se podían leer `producto.json` y bajar los archivos de `privado/` sin pagar. | Pedir `/l/<slug>/PRODUC~1.JSO` o `/l/<slug>/privado::$INDEX_ALLOCATION/archivo`. | Corregido (`npm test`) |
| 2 | Checkout | En modo real el navegador podía marcar su orden como "de prueba" y esconderla. | Enviar `test:true` o `?prueba=1` al checkout. | Corregido (revisado en código; se probará con la compra real) |
| 3 | Checkout | Comprar con el correo de otra persona cambiaba el nombre y teléfono de ese cliente. | Dos compras con el mismo correo y nombres distintos. | Corregido |
| 4 | Checkout | Doble clic creaba dos órdenes y dos correos. | Enviar dos veces el mismo checkout. | Corregido (`npm run test:pago`) |
| 5 | Pagos | El aviso de pago repetido podía duplicar correos; una orden reembolsada se podía reactivar. | Repetir el aviso de Mercado Pago. | Corregido (`npm run test:pago`) |
| 6 | Mercado Pago (pruebas) | El pago de ensayo se rechazaba con "e-mail corporativo". | Pagar en el sandbox con un correo que tiene cuenta real. | Corregido: en modo de prueba no se envía el correo del formulario |
| 7 | Mercado Pago (pruebas) | Un pago aprobado quedaba con alerta y sin entregar. | Pagar en el sandbox: `live_mode` llega en `true`. | Corregido |
| 8 | Panel · reembolso | El botón solo cambiaba el estado y no devolvía el dinero. | Reembolsar una orden pagada con Mercado Pago. | Corregido para devoluciones hechas en Mercado Pago. **Abierto:** la devolución automática por sistema, que el sandbox bloquea (401); se prueba en la compra real |
| 9 | Panel · ventas | Los totales contaban como máximo 1.000 órdenes. | Tener más de 1.000 órdenes en el periodo. | Por verificar (falta probar con muchas órdenes) |
| 10 | Clientes | El total gastado sumaba pesos con centavos de dólar. | Un cliente con compras en CLP y USD. | Corregido |
| 11 | Entrega | Los archivos se leían del disco del computador: no servía en línea. | Descargar tras una compra. | Corregido: depósito privado en Supabase con enlace de 1 minuto (`npm run test:entrega`) |
| 12 | Constructor · producto final | La opción para subir lo que recibe quien compra estaba escondida: una cajita sin estilo en el paso 2. | Editar una landing → paso 2 → bajo "Garantía". | Corregido: bloque "Producto final" con aviso si falta |
| 13 | Constructor · producto final | El archivo subido se perdía si no se presionaba "Siguiente". | Subir un archivo y salir. | Corregido: se guarda al subir |
| 14 | Constructor · vender | **Las landings creadas en el constructor no se podían comprar**: nunca se registraban como producto en la base. Solo Temple funcionaba. | Crear una landing, abrirla y presionar "Comprar". | Corregido: se registra al construir. Probado con compra y descarga |
| 15 | Constructor · precios | Cambiar el precio en el constructor no cambiaba lo que se cobraba, salvo que se apretara un botón aparte. | Editar el precio y comprar. | Corregido: el precio se actualiza al construir |
| 16 | Landing generada | Si la IA omitía la sección de compra, los botones "Comprar" no hacían nada y la página daba error. | Abrir `/l/prueba-asistente/` y presionar "Comprar". | Corregido: el formulario de compra se agrega siempre |
| 17 | Plantilla | No había forma de vender productos físicos: el checkout no pedía dirección ni cobraba envío. | Crear un producto físico. | Corregido: dirección, comuna, región, teléfono obligatorio y costo de envío. **Por verificar** con una compra completa |
| 18 | Constructor | Crear una landing obligaba a llenar formularios largos (290 campos en "Textos"). | "Nueva landing". | Corregido en lo principal: ahora se crea conversando. Los formularios quedan como alternativa |

| 19 | Constructor · IA | Si la IA olvidaba un dato de relleno (enlaces del pie, texto legal del formulario), se descartaba la landing completa tras 4 minutos de trabajo. | Crear una landing con IA; error "Sección (footer).columnas: falta columnas". | Corregido: esos datos se completan con valores estándar |
| 20 | Constructor · IA | La respuesta de la IA fallaba con "Unexpected token" por una marca invisible (BOM) al inicio del archivo. | Pedir a la IA que decida campos. | Corregido |
| 21 | Página de gracias | Con un producto físico pagado la página daba error (buscaba un enlace de acceso que no existe). Con una orden reembolsada se quedaba "esperando el pago". | Pagar un producto físico; abrir `gracias.html` de una orden reembolsada. | Corregido: muestra el estado del pedido o el reembolso |
| 22 | Panel · despacho | No había cómo gestionar el envío de un producto físico. | Abrir una orden de producto físico. | Corregido: pedido al proveedor, número de seguimiento (con correo al cliente) y entregado. **Por verificar** en pantalla |
| 23 | Landing · celular | Dos botones "Comprar" a la vez (cabecera y barra fija). | Abrir la landing a 390 px y bajar. | Por verificar: corregido con CSS, falta verlo en pantalla |
| 24 | Landing · franja superior | Quedaban separadores sueltos ("Despacho a domicilio dentro de Chile · ·") cuando el texto tenía una sola parte. | Landing creada por la IA con un aviso corto. | Corregido |
| 25 | Constructor · validación | Los valores estándar se aplicaban después de validar, así que la landing igual fallaba. | Crear una landing con IA. | Corregido: se completan antes de validar |
| 26 | Constructor · editar | Editar una landing obligaba a recorrer formularios, y la subida del producto final seguía siendo difícil de encontrar. | "Editar" en una landing. | Corregido: "Editar con la IA" abre un chat con la landing al lado. La IA pide el producto final dentro de la conversación |
| 27 | Landing · precio | Sin precio anterior, la portada mostraba "$0 · Ahorras $-16.990" y una nota con "$0". | Crear una landing sin precio tachado. | Corregido: el tachado, el ahorro y la nota se ocultan |

### Prueba completa de un producto digital creado y editado conversando (16-11-2026)

Landing de ensayo `portafolio-listo` ("Portafolio Listo", una plantilla HTML para fotógrafos, marcada como dato de prueba):

- Creación: con una sola descripción larga, la IA separó para quién es, qué resuelve, qué incluye, el precio y la firma (41 s) y preguntó solo lo que faltaba. Escribió la landing en 3 minutos y medio, al primer intento.
- Edición por chat: al abrir, la IA avisó que faltaba el producto final y ofreció subirlo ahí mismo. Subí un archivo, quedó guardado en Supabase y asociado a la landing.
- "Cambia el precio a 16990": pidió confirmación y lo aplicó en segundos; la API pasó a cobrar $16.990.
- "Haz el titular más directo…": la IA lo cambió en 50 s ("Tu portafolio de fotografía" → "Sitio web listo para fotógrafos"). "Deshacer" lo devolvió al original sin tocar el precio.
- Compra de prueba: orden por $16.990, pagada, y descarga del archivo desde Supabase con enlace firmado.

### Prueba completa de un producto físico creado conversando (16-11-2026)

Landing de ensayo `cuello-en-calma-2` ("Cuello en Calma", marcada como dato de prueba), creada desde "Nueva landing" con el chat:

- La IA sugirió nombres (33 s), decidió público, problema, contenido y tono, escribió la landing y creó la imagen de portada (unos 7 minutos en total).
- Los textos hablan de un producto físico con despacho, sin testimonios inventados ni promesas médicas, y sin mencionar el costo ni el proveedor.
- Compra por API: sin dirección → rechaza; sin teléfono → rechaza; completa → orden por $26.980 ($23.990 + $2.990 de envío).
- Despacho: no deja despachar sin pago; pedido al proveedor → enviado con seguimiento (correo al cliente) → entregado. La página del pedido muestra el seguimiento.

## Abiertos conocidos

- **Productos físicos:** el panel todavía no muestra el enlace del proveedor ni el costo en la orden (están guardados en la ficha, en privado). Falta el seguimiento automático con el transportista.
- **Reintento de creación:** si la creación falla y se empieza una conversación nueva con el mismo nombre, queda una landing vacía con el nombre anterior.
- **Por ver en pantalla (el panel de vista previa estaba oculto durante la prueba):** los botones de despacho del panel, el formulario de dirección en la landing, la landing en celular y la subida de fotos y el dictado en el chat.
- **Vista de celular:** el panel de vista previa usado para probar no desplaza la página en tamaño celular, así que el arreglo de los dos botones "Comprar" (n.º 23) sigue sin verse en pantalla.
- **En el editor conversacional no se probaron:** subir fotos y ubicarlas con la IA, crear la imagen de portada desde ahí, el dictado, agregar un enlace como producto, quitar un entregable, exportar el ZIP y los archivos de bonos.
- **Edición conversacional de Temple:** no se abrió, para no modificar esa landing.
- **Imágenes en el chat:** la IA recibe las fotos subidas y las usa, pero todavía no las "mira" para describirlas.
- **Selector de imágenes:** muestra una lista larga de nombres de archivo en vez de miniaturas.
- **Paso "Textos":** sigue siendo un formulario muy largo para quien lo abra en modo avanzado.
- **Reembolso automático por sistema** y **aviso automático de Mercado Pago:** se prueban cuando la API esté en línea.
