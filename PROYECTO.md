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
- [ ] Con 5 comienzos de prueba, al menos 3 continuaciones son frases en español legibles y gramaticalmente razonables.
- [ ] Hay una página web pública donde se escribe un comienzo y el modelo lo continúa en menos de 5 segundos.
- [ ] El entrenamiento completo se hace en mi ordenador en menos de 24 horas.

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

## Fases y estado
1. Preparar los textos: hecha (100 MB de Wikipedia, tokenizador y reparto entrenamiento/examen)
2. Entrenar el modelo: hecha (entrenamiento 1, ver RESULTADOS.md)
3. Probarlo y ajustar: en curso
4. Demo web: pendiente

## Siguiente tarea
Añadir a la generación el sorteo top-p y la penalización por repetir, y evaluar con ellos el modelo actual (entrenamiento 1) usando la forma de evaluar fijada. Después, preparar el entrenamiento 2 con los 12 trozos de Wikipedia que quedan.
