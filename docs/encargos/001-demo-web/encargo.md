# Encargo 001-demo-web

Aprobado por el usuario el 2026-12-01.

**Qué quieres:** un componente de la demo de mini-gpt, `<mini-gpt-demo>`, en `web/`, listo para incrustarse en la web del portfolio (que englobará este y otros proyectos). Tiene cuatro partes:
1. **Escribir:** pones un comienzo (o eliges uno de los 5 de prueba) y el modelo lo continúa trozo a trozo, en directo. Hay un control de temperatura y un botón para parar.
2. **Probabilidades:** al tocar un trozo escrito, ves los que el modelo se planteaba en ese paso y con qué probabilidad.
3. **Mapa de atención:** al tocar un trozo escrito, ves cuánto miraba el modelo a cada trozo anterior al elegirlo, con un selector de capa.
4. **Evolución del entrenamiento:** del paso 0 al 60.000, con los textos y la curva del error.

Incluye una explicación breve y honesta: se ejecuta entero en el navegador y **se inventa los datos** (aprende cómo suena el texto, no qué es verdad). Además, una página mínima en `web/index.html` que solo contiene el componente, para probarlo y publicarlo.

**Límites:**
- No es una web completa: sin menú, sin cabecera de sitio, sin otras páginas. El componente no toca los estilos de la página que lo contiene.
- No se toca el motor (`web/motor/`) ni el modelo (`web/modelo/`).
- No hay servidor. 0 €, sin cookies, sin analítica, sin formularios y sin pedir datos. Las fuentes las pone la página que lo contiene, sin llamar a Google.
- Solo en español.
- Aspecto del portfolio (fondo oscuro, acento azul suave, Space Grotesk, Inter y JetBrains Mono), con colores y fuentes que el portfolio pueda cambiar desde fuera.
- La página mínima se publica en GitHub Pages (`https://noobiedeviedoo.github.io/mini-gpt/`, ya activado en modo «GitHub Actions»), sola, cada vez que cambia la rama principal.

**Estará bien cuando:**
- Se incrusta en una página con una etiqueta y una línea de script, indicando de dónde cargar el modelo, y funciona.
- Escribes un comienzo y en menos de 5 segundos aparece la continuación (una vez descargado el modelo), en el móvil y en el ordenador.
- Mientras se descargan los 28 MB se ve el progreso, y el modelo solo se descarga cuando alguien va a usar la demo, no al abrir la página.
- Al tocar un trozo se ven sus probabilidades y su mapa de atención.
- La evolución enseña los textos y la curva del error del paso 0 al 60.000.
- Se usa bien con el dedo a 360 px de ancho y con teclado, sin desplazamiento lateral.
- La prueba del motor sigue pasando (`node web/motor/pruebas/prueba.mjs`).

**Puedo decidir solo:** la distribución interna, los textos de ayuda, el diseño del mapa y de la curva, los valores por defecto y los ajustes avanzados, las pruebas, la publicación en Pages y cómo se incrusta.

**Debo preguntarte:**
- Cualquier cambio en el modelo o en el motor.
- Cualquier cosa con coste o que use servicios externos.

## Contexto técnico para quien construya

- Lee `web/motor/LEEME.md`: API del motor (`Tokenizador.cargar`, `MiniGPT.cargar` con progreso, `generar` con `candidatos` y `atencion` por paso) y formato de `web/modelo/evolucion.json`.
- Valores por defecto evaluados: temperatura 0,7, top-p 0,9, penalización 1,2.
- Los 5 comienzos de prueba: «La ciudad de», «El río», «En el año 1950,», «La especie», «El partido político».
- Todo el texto y los nombres de código en español (ver `CLAUDE.md`).
- `web/package.json` declara `"type": "module"` para que Node ejecute la prueba del motor.
- Las pruebas nuevas de la página deben añadirse a `comprobaciones` en `.fabrica.json`.
- Para publicar en Pages hace falta un flujo de GitHub Actions que suba la carpeta `web/` al hacer push a `main`. El modelo (`web/modelo/`) debe poder cargarse también desde otra web (el portfolio): GitHub Pages ya responde con `Access-Control-Allow-Origin: *`.

## Cambios pedidos

- 2026-12-01: El usuario autoriza los commits en la rama del encargo (`fabrica/001-demo-web`). Se ha añadido a `CLAUDE.md` como excepción a la norma de no guardar a mitad de sesión. La primera ronda dejó el trabajo sin commit: hay que hacer commit, pasar las comprobaciones oficiales, la revisión y la vista en el navegador.
- 2026-12-01: Cambios de interfaz pedidos por el usuario tras probar la primera versión. Hoy todo parece un menú genérico: botones y textos iguales, sin que se distinga qué es para escribir, qué es el resultado y qué es «mirar dentro del modelo».
  1. **El campo del comienzo tiene que parecer editable.**
     - Título «Escribe un comienzo» y texto de ayuda dentro cuando está vacío («Escribe aquí lo que quieras…»).
     - Borde e icono de lápiz que lo distingan de los botones.
     - Los 5 ejemplos, debajo y separados, con la etiqueta «o prueba un ejemplo:» y aspecto de etiqueta pequeña (no de botón grande): son atajos para rellenar el campo.
  2. **Pestaña Escribir dividida en tres secciones numeradas**, cada una con título y una frase de para qué sirve:
     - ① **Escribe un comienzo:** el campo, los ejemplos, la temperatura, los ajustes avanzados y el botón Escribir/Parar.
     - ② **Lo que ha escrito el modelo:** el texto, con la indicación «Toca cualquier trozo para ver qué pasó por dentro».
     - ③ **Por dentro: cómo eligió «X»:** con anterior/siguiente para moverse entre trozos.
       - Las probabilidades y la atención dejan de ser un menú con dos botones. Se ven a la vez, como dos tarjetas con su propia pregunta y explicación: «¿Qué opciones tenía?» y «¿En qué se fijaba?». En el ordenador van lado a lado; en el móvil, una debajo de otra.
       - Explicar las capas: «El modelo tiene 6 capas, una encima de otra; las primeras se fijan en cosas sencillas (qué palabra va junto a cuál) y las últimas en el sentido de la frase».
       - El selector de capa pasa a ser una fila de botones 1–6, no un deslizador.
  3. **Evolución del entrenamiento:** sigue en su pestaña, con el mismo estilo de secciones con título.
  4. **Arreglos vistos en la revisión:**
     - «Ajustes avanzados» debe parecer desplegable (flecha).
     - El título de probabilidades debe leer bien el trozo elegido («Eligió «.»», no «Eligió . .»).
     - Las líneas del texto escrito no deben empezar con un espacio visible.
     - La línea del error de entrenamiento debe distinguirse de la de validación en la curva.
     - Quitar el hueco en blanco entre la nota de descarga y la caja de texto.
