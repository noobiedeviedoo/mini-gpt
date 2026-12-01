# mini-gpt

## Qué es
Un modelo de lenguaje pequeño que entreno desde cero con textos en español y que genera frases sencillas.

## Para qué
Demostrar en mi portfolio que conozco las bases de cómo funciona un modelo de lenguaje. De paso, aprenderlas a fondo.

## Alcance
### Entra
- Preparar los textos.
- Entrenar el modelo.
- Una forma de probarlo.

### No entra
- Competir con modelos grandes.
- Que responda como un chat.
- Que sea un proyecto muy grande.

## Terminado cuando
- [x] Con 5 comienzos de prueba, al menos 3 continuaciones son frases en español legibles y gramaticalmente razonables.
- [ ] Hay una página web pública donde se escribe un comienzo y el modelo lo continúa en menos de 5 segundos.
- [x] El entrenamiento completo se hace en mi ordenador en menos de 24 horas.

## Decisiones
- 2026-11-30: Lenguaje Python.
- 2026-11-30: Se usa PyTorch.
- 2026-11-30: Los textos de entrenamiento salen de Wikipedia en español.
- 2026-11-30: Todo gratis, sin servicios de pago.
- 2026-11-30: Python 3.12 con uv para las dependencias.
- 2026-11-30: Código, comentarios y documentación en español (cambia el «código en inglés» del diseño inicial).
- 2026-11-30: Tokenizador BPE por bytes de 8.000 trozos, con la librería `tokenizers` (no programado a mano).
- 2026-11-30: Modelo de 13,8 M parámetros: 6 capas, 6 cabezas, 384 números por trozo, contexto de 256.
- 2026-11-30: Para mejorar, más texto antes que más tiempo de entrenamiento: añadir más Wikipedia y otros textos (ver RESULTADOS.md).
- 2026-11-30: Forma de evaluar el criterio 1, fijada antes de ver resultados: temperatura 0,7, 5 sorteos por comienzo; un comienzo aprueba con 3 de 5 sorteos correctos.
- 2026-11-30: Evaluación del entrenamiento 1: no cumple todavía el criterio 1 (1 de 5 a temperatura 0,8; ver RESULTADOS.md).
- 2026-12-01: Al sortear se usan top-p 0,9 y penalización por repetir 1,2 (valores fijados antes de evaluar). Cada modelo se evalúa sin ayudas (para comparar modelos) y con ayudas (para el criterio).
- 2026-12-01: Texto de entrenamiento: toda Wikipedia en español menos el trozo 4 (que se reserva para el examen), sin líneas con huecos de plantilla y con un máximo de ~120 artículos por molde.
- 2026-12-01: El modelo bueno es el del entrenamiento 3 (60.000 pasos, 983 M trozos): cumple el criterio 1 (3 de 5 sin ayudas, 4 de 5 con ayudas) en 46 minutos de entrenamiento.
- 2026-12-01: La demo funciona en el navegador con un motor propio en JavaScript (sin servidor ni librerías), con pesos en fp16 (27,6 MB). Enseña: continuar texto, probabilidades, mapa de atención y evolución del entrenamiento.
- 2026-12-01: La página de la demo la construye la fábrica (`/fabrica:encargo`); el motor (`web/motor/`) lo hace Claude en la terminal.
- 2026-12-01: La demo es un componente (`<mini-gpt-demo>`) para incrustar en la futura web del portfolio, con el aspecto de su diseño; no es una web propia. Lleva solo una página mínima de escaparate.
- 2026-12-01: La demo se publica en GitHub Pages (`https://noobiedeviedoo.github.io/mini-gpt/`).

## Fases y estado
1. Preparar los textos: hecha (100 MB de Wikipedia, tokenizador y reparto entrenamiento/examen)
2. Entrenar el modelo: hecha (entrenamiento 1, ver RESULTADOS.md)
3. Probarlo y ajustar: hecha (entrenamientos 2 y 3; el modelo 3 cumple el criterio 1)
4. Demo web: en curso (componente construido en la rama `fabrica/001-demo-web` y comprobado; falta revisarlo y publicarlo)

## Siguiente tarea
Probar la demo en local, pedir los últimos cambios (saltos de línea del texto y caché de versiones) y publicarla con `/fabrica:publicar`. Después, comprobar que se ve en GitHub Pages, también con bloqueador de anuncios.
