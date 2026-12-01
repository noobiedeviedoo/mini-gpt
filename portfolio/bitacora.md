# Bitácora de mini-gpt

## 2026-11-30: Definición, datos, tokenizador, modelo y primer entrenamiento

### Qué se hizo
- **Definición del proyecto** en `PROYECTO.md` y repositorio público en GitHub con el tema `portfolio`.
- **[ETAPAS.md](../ETAPAS.md):** explicación de las 8 etapas para entrenar un modelo de lenguaje y por qué hace falta cada una.
- **Etapa 1, el texto:** `scripts/preparar_muestra.py` descarga 1 de los 13 trozos de Wikipedia en español (Hugging Face, `wikimedia/wikipedia`) y lo limpia. Quita las secciones de referencias y enlaces, las líneas cortas y los artículos de menos de 500 caracteres. Salen 100 MB y 36.325 artículos.
- **Etapa 2, el troceo:** comparé letras, palabras y BPE de 1.000 a 16.000 trozos sobre la muestra real. Elegimos **BPE de 8.000**. Lo crea `scripts/entrenar_tokenizador.py`.
- **Etapa 3, a números:** `scripts/preparar_datos.py` trocea cada artículo, lo cierra con `<|fin|>`, baraja los artículos y separa un 10 % para el examen. Salen 25,0 M trozos de entrenamiento y 2,8 M de examen.
- **Etapa 4, el modelo:** `scripts/modelo.py`, un GPT de 13,8 M parámetros. Sin entrenar, su error es 9,10, igual que adivinar al azar (ln 8.000 = 8,99).
- **Etapa 5, el entrenamiento:** `scripts/entrenar.py`. Fueron 15.000 pasos y unas 2 h 30 min. El error de examen bajó de 9,04 a **3,26**. Los resultados completos están en [RESULTADOS.md](../RESULTADOS.md).
- **Etapa 6, evaluar:** `scripts/probar.py` hace que el modelo continúe textos. Con 3 sorteos por comienzo, aprueba **1 de 5 a temperatura 0,8** y 4 de 5 a 0,6. Veredicto: **todavía no cumple** el criterio 1, porque el aprobado a 0,6 no es sólido (detalle en RESULTADOS.md).

### Decisiones
- BPE de 8.000 trozos, hecho con la librería `tokenizers`. En el diseño se pensó programarlo a mano; se optó por la librería para avanzar.
- Modelo de 6 capas, 6 cabezas y 384 números por trozo, con 256 de contexto.
- Cinco comienzos fijos para comparar la evolución: «La ciudad de», «El río», «En el año 1950,», «La especie», «El partido político».
- Código, comentarios y documentación en español.
- Forma de evaluar fijada para el futuro: temperatura 0,7, 5 sorteos por comienzo, aprueba con 3 de 5.

### Problemas y cómo se resolvieron
- **El entrenamiento iba unas 10 veces más lento de lo esperable.** La causa era la memoria de la gráfica, fijada a 810 MHz para evitar cortes de sonido. En modo rendimiento (Super+G) iba 12 veces más rápido: 45 ms por paso frente a 550.
- **Python se cerró de golpe (segfault) en el paso 13.050** al leer datos del disco con `np.memmap`. Ahora los datos se cargan enteros en memoria. Se reanudó desde el punto guardado del paso 13.000.
- **El primer registro salía vacío**, porque Python guarda la salida en un búfer si escribe en un archivo. Se lanza con `PYTHONUNBUFFERED=1`.

### Qué hay que entender de esto
- **Un modelo de lenguaje solo adivina el siguiente trozo de texto.** Entrenar es repetir millones de veces «adivina, mide el error, corrige un poco». La gramática no se programa: sale sola.
- **El tokenizador es un equilibrio.**
  - Con muchos trozos distintos, el modelo gasta parámetros en la tabla de embeddings (por palabras serían ~18 M, el modelo entero).
  - Con pocos, el texto se alarga y el modelo «ve» menos de golpe.
  - BPE queda en medio: funde las parejas de trozos más frecuentes hasta llegar al tamaño pedido.
- **Los caracteres raros del vocabulario (`Ġ`, `Ã³`) no son un error.** Son bytes «disfrazados» para poder guardarlos en un archivo de texto: `Ġ` es el espacio y `Ã³` es la «ó».
- **El examen es lo que dice si aprende o memoriza.** El error de examen bajó siempre, pero la distancia con el de entrenamiento creció de 0,04 a 0,25: empezaba a memorizar. El dropout y el weight decay ayudan a frenarlo.
- **Casi todo se aprende al principio.** En 500 pasos, el error baja de 9 a 4,7; el resto es afinar.
- **El modelo aprende cómo suena el texto, no qué es verdad.** Escribe con gramática correcta pero se inventa ciudades y ríos. Eso es «alucinar».
- **Más texto mejora más que más tiempo.** Con el texto actual el modelo ya ha tocado techo. El siguiente salto vendrá de añadir más Wikipedia y otros textos (por ejemplo, clásicos de dominio público), no de entrenar más rato.
- **En modelos pequeños, la velocidad la marca la memoria de la gráfica**, más que su potencia de cálculo.
- **Evaluar también se puede hacer mal.** Si se cambia la forma de evaluar después de ver los resultados (aquí, bajar la temperatura), el aprobado no vale. Además, con pocos sorteos manda la suerte. La forma de evaluar se fija antes.
- **El modelo escribe bien lo que más ha visto.** «La ciudad de» sale bien porque hay miles de artículos de municipios casi iguales; «El río» sale mal porque ha visto menos.

### Siguiente
1. Añadir a la generación el sorteo top-p y la penalización por repetir, y evaluar el modelo actual con la forma de evaluar fijada.
2. Entrenamiento 2 con los 12 trozos de Wikipedia que quedan (unos 300 M trozos distintos).

### Punto de partida para la próxima sesión
- **En git:** código, documentación y el registro del entrenamiento 1.
- **Solo en el ordenador** (carpeta `datos/`, fuera de git por tamaño):
  - el texto y el tokenizador;
  - `train.bin` y `val.bin`;
  - los modelos guardados en `datos/puntos/`: `paso0.pt` (sin entrenar), `mejor.pt` (paso 14.500) y `ultimo.pt` (paso 15.000);
  - `entrenamiento.log`.
- **Si `datos/` se pierde,** se regenera así: `preparar_muestra.py` → `entrenar_tokenizador.py` → `preparar_datos.py` → `entrenar.py`, todos con `uv run scripts/...`.
- **Probar el modelo:** `uv run scripts/probar.py` (o con un comienzo propio, por ejemplo `uv run scripts/probar.py "Madrid es"`).
- **Antes de entrenar,** pulsar Super+G (modo rendimiento): 45 ms por paso frente a 550. Lanzar con `PYTHONUNBUFFERED=1` para ver el registro al momento.

## 2026-12-01: Ayudas al sorteo, entrenamientos 2 y 3, y motor web

### Qué se hizo
- **Ayudas al sorteo:** top-p y penalización por repetir en `generar` (`scripts/modelo.py`) y en `scripts/probar.py`. Se evaluó el modelo 1 sin ayudas, con solo top-p y con las dos: aprueba 2, 3 y 4 de 5 comienzos.
- **Entrenamiento 2:** toda Wikipedia en español (menos el trozo del examen) con limpieza nueva: fuera los huecos de plantilla y límite a los artículos en serie. Son 1.117 M trozos, preparados con `scripts/preparar_corpus.py`. Mismo modelo y mismos 15.000 pasos que el 1, en 12 minutos.
- **Entrenamiento 3:** lo mismo que el 2, pero con 60.000 pasos, en 46 minutos. Error 3,13 en todas partes (el modelo 1: 3,27 en su examen y 3,42 fuera). **Cumple el criterio 1**: 3 de 5 sin ayudas y 4 de 5 con ayudas.
- **Motor web:** `scripts/exportar_web.py` saca el modelo a `web/modelo/`. En `web/motor/` está el tokenizador, el modelo y el sorteo en JavaScript, sin librerías. Comprobado contra PyTorch: mismo troceo y mismas puntuaciones (diferencia de 0,00002). Escribe 40 trozos en 0,64 s.
- Todo el detalle está en [RESULTADOS.md](../RESULTADOS.md).

### Decisiones
- Ayudas al sorteo: top-p 0,9 y penalización 1,2, fijados antes de evaluar. Cada modelo tiene dos notas: sin ayudas y con ayudas.
- Para comparar entrenamientos, se mantienen el tokenizador y el examen. El trozo 4 se queda fuera del texto de entrenamiento.
- Tras el entrenamiento 2 se probó primero dar más trabajo al modelo (entrenamiento 3) y no mezclar fuentes. La mezcla queda como mejora futura.
- Demo con motor propio en JavaScript y cuatro partes: continuar texto, probabilidades, mapa de atención y evolución del entrenamiento. La página la hace la fábrica.

### Problemas y cómo se resolvieron
- **El entrenamiento 2 parecía peor que el 1 en el examen** (3,28 frente a 3,26). El examen salía del mismo trozo de Wikipedia que el texto del modelo 1, que «jugaba en casa». Se comprobó examinando a los dos modelos en los dos tipos de texto.
- **Mi conclusión de ayer era solo medio cierta.** Dije «más texto antes que más tiempo», pero con el mismo trabajo el texto nuevo apenas mejoró. Lo que funcionó fue más trabajo con texto nuevo.
- **Preparar 4,2 GB de texto sin llenar la memoria:** `preparar_datos.py` ahora trocea por bloques y escribe sobre la marcha. Se comprobó que con la muestra da exactamente los mismos archivos que antes.

### Qué hay que entender de esto
- **Un modelo «sabe» más de lo que parece.** Tras «el primer vice» daba un 95 % a «presidente», pero el sorteo eligió algo del 1,4 % y salió «vicealdemo». Top-p corta esa cola de trozos improbables.
- **Los bucles no son mala suerte:** el modelo cree de verdad que toca repetir (un 66 % a repetir «Tamayo»). Solo la penalización los frena. Top-p solo, de hecho, los empeora.
- **Ninguna ayuda al sorteo hace al modelo más listo.** Solo elige mejor entre lo que ya sabe.
- **Un examen tiene que ser neutral.** Si se parece más al texto de un modelo que al de otro, favorece a ese modelo aunque no haya visto sus preguntas.
- **Memorizar moldes da puntos fáciles en pruebas pequeñas.** El modelo 1 escribía bien «La ciudad de» porque se sabía de memoria miles de artículos de municipios casi iguales.
- **El error sobre millones de trozos es más fiable que leer 25 frases.** Una mejora de 26 a 23 «opciones de duda» casi no se nota en 25 frases.
- **Con el mismo trabajo, releer texto vale casi lo mismo que texto nuevo** (al menos hasta ~10 veces). Lo que mejora el modelo es más trabajo. Ahora el límite es su tamaño.
- **Ejecutar un modelo es mucho más barato que entrenarlo:** 13,8 M parámetros caben en 28 MB y escriben en menos de un segundo en JavaScript puro.

### Siguiente
Encargar a la fábrica la página de la demo con `/fabrica:encargo` (texto propuesto en la sesión), usando `web/motor/`.

### Punto de partida para la próxima sesión
- **Modelo de la demo:** `datos/puntos3/mejor.pt` (paso 57.000), exportado a `web/modelo/` con `uv run scripts/exportar_web.py`.
- **Comprobar el motor:** `node web/motor/pruebas/prueba.mjs`.
- **Solo en el ordenador** (`datos/`, fuera de git):
  - `corpus.txt` (4,2 GB);
  - `train2.bin` (2,2 GB, usado por los entrenamientos 2 y 3);
  - los puntos guardados en `puntos/`, `puntos2/` y `puntos3/`;
  - los registros `entrenamiento*.log`.

  Se regeneran con `preparar_corpus.py` → `preparar_datos.py --entrada corpus.txt --train train2.bin --examen 0` → `entrenar.py --train train2.bin --pasos 60000 --cada 1000 ...`.
- **Probar un modelo:** `uv run scripts/probar.py --puntos puntos3`. Por defecto usa las ayudas; sin ayudas: `--top-p 1 --penalizacion 1`.
