---
name: humanizar-textos
description: Escribe, revisa y humaniza los textos de producto.json de una landing a partir de la ficha del producto y los campos de su plantilla.
---

# Humanizar textos de landings

Usa este skill para escribir o revisar los textos de `producto.json`. Lee la ficha del producto (qué es, para quién, precio, bonos, garantía, tono y país), el `CAMPOS.md` de la plantilla elegida y, cuando corresponda, `plantillas/BIBLIOTECA.md`. Respeta el tono y país indicados; por defecto escribe en español neutro-chileno natural, de tú. Si falta un dato indispensable, solicítalo; no lo inventes. Para una revisión, conserva los datos y estructura existentes y señala afirmaciones que requieran respaldo.

## Proceso

1. Aplica primero las reglas de `C:/Users/ideas/.codex/skills/humanizer/SKILL.md` y `C:/Users/ideas/.codex/skills/humanizar-texto-es/SKILL.md` y sus referencias. Después aplica las reglas de landings de este documento y, al final, ejecuta el revisor.
2. Haz un inventario de hechos proporcionados: cifras, nombres, precio, condiciones, objetos y situaciones reales del cliente. Distingue hechos de hipótesis.
3. Ordena el argumento por secciones: qué debe entender el lector, qué lo demuestra y qué acción sigue. Cada sección aporta algo. Usa demostraciones y características reales si no hay prueba social.
4. Redacta todos los campos necesarios según `CAMPOS.md`, con una bajada clara que explique qué es y para quién. Respeta sus largos recomendados; para P4, hero hasta 32 caracteres, otros títulos de sección hasta 55 y títulos de tarjetas hasta 45. Busca titulares de máximo dos líneas; el límite de caracteres es una aproximación, comprueba el diseño cuando esté disponible. No rellenes con datos plausibles sin confirmar.
5. Ejecuta `node skills/humanizar-textos/scripts/revisar.mjs ruta/producto.json --campos ruta/CAMPOS.md`. También acepta un archivo de texto, texto literal o `-` para entrada estándar. Sin `--campos`, usa las recomendaciones P4 incluidas en el script. La nota y los avisos son heurísticos, no prueban veracidad ni calidad.
6. Reescribe lo marcado con criterio, revisa también afirmaciones, ortografía y campos completos. No cambies automáticamente palabras ni aceptes falsos positivos sin leer el contexto. Vuelve a ejecutar el revisor.
7. Entrega `producto.json` válido, con la estructura y campos de la plantilla. Indica los datos faltantes o afirmaciones pendientes de respaldo. No inventes valores para completar la página.

## Voz y honestidad

Escribe como una persona que explica el producto a otra: frases cortas, ritmo variado, una idea clara, sustantivos concretos y verbos en lugar de abstracciones. Usa el detalle que ayuda a imaginar el uso: «4 minutos en tu teléfono» si está confirmado, en vez de «una solución integral». Los botones nombran la acción. No fuerces modismos chilenos ni copies la voz íntima de Temple cuando la marca pida otra.

Evita «descubre», «potencia», «transforma tu vida», «en el mundo actual», «sumérgete», «desbloquea», «revoluciona», «experiencia única», «llévalo al siguiente nivel», «¡Sin más preámbulos!», «innovador», «sin igual», «marcar la diferencia», «un antes y un después» y las demás expresiones de `datos/cliches.json`. Evita «no es solo X, es Y», tríadas de adjetivos, preguntas retóricas en cadena, rayas largas (—), signos ¡¿ de exceso y emojis. Conserva los signos de apertura normales que exija el español. No conviertas una regla de estilo en sustituciones ciegas.

No prometas efectos médicos ni resultados garantizados. Nunca inventes testimonios, reseñas, cifras de clientes, prensa, descuentos, urgencia ni resultados. Usa exclusivamente condiciones, cifras y afirmaciones respaldadas por la ficha; si falta respaldo, omite la afirmación o pide el dato. La garantía debe describir sus condiciones reales, sin garantizar un resultado de salud.

## Ejemplos de tono

Los siguientes son ejemplos de redacción, no afirmaciones ni datos para otros productos:

- Antes: «Descubre una experiencia única para transformar tu vida». Después: «Una guía para entrenar a tu ritmo».
- Antes: «Potencia tu bienestar con una solución innovadora». Después: «Abres la guía y ves qué hacer hoy».
- Antes: «Optimiza tu rutina de manera fácil, rápida y efectiva». Después: «Cada sesión te indica cuándo empezar y cuándo parar».
- Antes: «No es solo un PDF, es una revolución». Después: «La guía organiza tus ejercicios por semana».
- Antes: «Desbloquea tu máximo potencial». Después: «Practica en privado desde tu teléfono».
- Antes: «En el mundo actual, el tiempo es fundamental». Después: «Revisa cuánto dura cada sesión antes de empezar».
- Antes: «¿Quieres cambiar? ¿Buscas resultados? ¿Estás listo?». Después: «Elige la ruta que quieres practicar».

## Adaptación a Chile

Para Chile usa tú, nunca vosotros, os ni vuestro. Prefiere celular a móvil y computador a ordenador; usa plata o dinero según el tono. Evita «vale», «guay» y «currar»; sustituye «coger» por tomar o agarrar según el contexto. Escribe los precios en CLP con punto de miles. Para otros países de Latinoamérica con precios en USD usa español neutro.
