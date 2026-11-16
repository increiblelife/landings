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

## Abiertos conocidos

- **Celular (390 px):** se ven dos botones "Comprar" a la vez (cabecera y barra fija).
- **Productos físicos:** falta la gestión del pedido al proveedor en el panel (marcar como pedido, número de seguimiento), la página pública "Sigue tu pedido" y los correos de despacho.
- **Imágenes en el chat:** la IA recibe las fotos subidas y las usa, pero todavía no las "mira" para describirlas.
- **Selector de imágenes:** muestra una lista larga de nombres de archivo en vez de miniaturas.
- **Paso "Textos":** sigue siendo un formulario muy largo para quien lo abra en modo avanzado.
- **Reembolso automático por sistema** y **aviso automático de Mercado Pago:** se prueban cuando la API esté en línea.
