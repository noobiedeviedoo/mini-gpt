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

### Decisiones
- BPE de 8.000 trozos, hecho con la librería `tokenizers`. En el diseño se pensó programarlo a mano; se optó por la librería para avanzar.
- Modelo de 6 capas, 6 cabezas y 384 números por trozo, con 256 de contexto.
- Cinco comienzos fijos para comparar la evolución: «La ciudad de», «El río», «En el año 1950,», «La especie», «El partido político».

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

### Siguiente
Etapa 6: evaluar el modelo final con los 5 comienzos y decidir si cumple el primer criterio de terminado.
