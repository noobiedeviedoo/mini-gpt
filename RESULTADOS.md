# Resultados

Qué ha salido de cada entrenamiento de mini-gpt, cómo se comportó y qué se aprendió. Las etapas del proceso están explicadas en [ETAPAS.md](ETAPAS.md).

**Resumen.** Ha habido tres entrenamientos del mismo modelo (13,8 M parámetros):

| | Texto | Trozos vistos | Error en el examen | Error en el resto de Wikipedia | Criterio 1 sin / con ayudas |
|---|---|---|---|---|---|
| Entrenamiento 1 | 100 MB de Wikipedia, releídos 10 veces | 246 M | 3,27 | 3,42 | 2 de 5 / 4 de 5 |
| Entrenamiento 2 | Toda Wikipedia, mejor limpia | 246 M | 3,29 | 3,29 | 2 de 5 / 3 de 5 |
| **Entrenamiento 3** | Toda Wikipedia, mejor limpia | **983 M** | **3,13** | **3,13** | **3 de 5 / 4 de 5** |

El modelo del **entrenamiento 3** es el mejor, cumple el criterio 1 y es el que usa la demo web.

---

## Entrenamiento 1 (2026-11-30)

**En una frase:** de no saber nada a escribir con gramática correcta y estilo de Wikipedia en unas 2 horas. Pero se inventa los datos, y con este texto ya ha llegado a su límite.

### Configuración

| Pieza | Valor |
|---|---|
| Texto | 100 MB de Wikipedia en español (1 de los 13 trozos de `wikimedia/wikipedia`, versión 20231101.es), limpiado. 36.325 artículos |
| Reparto | 90 % para entrenar (25,0 M trozos), 10 % para el examen (2,8 M trozos), separados por artículos enteros |
| Tokenizador | BPE por bytes, 8.000 trozos distintos, entrenado con la librería `tokenizers` |
| Modelo | Transformer tipo GPT: 6 capas, 6 cabezas de atención, 384 números por trozo, contexto de 256 trozos. **13,8 millones de parámetros** |
| Entrenamiento | 15.000 pasos de 64 fragmentos × 256 trozos = 246 M trozos vistos (unas 10 pasadas por el texto). Learning rate de 1e-3 a 1e-4, dropout 0,1, weight decay 0,1 |
| Máquina | Mi ordenador: NVIDIA RTX 3080 (10 GB) |

### Cómo bajó el error

El *error* (loss) mide cuánto se sorprende el modelo con el trozo que de verdad venía después. Cuanto más bajo, mejor adivina. Al empezar vale ln(8.000) ≈ 9: es lo que da adivinar al azar.

| Paso | Trozos vistos | Error en entrenamiento | Error en examen | Diferencia |
|---|---|---|---|---|
| 0 | 0 M | 9,04 | 9,04 | 0,00 |
| 500 | 8 M | 4,70 | 4,75 | 0,04 |
| 1.000 | 16 M | 4,21 | 4,26 | 0,04 |
| 1.500 | 25 M | 3,92 | 4,01 | 0,08 |
| 3.000 | 49 M | 3,59 | 3,71 | 0,12 |
| 4.500 | 74 M | 3,44 | 3,58 | 0,15 |
| 6.000 | 98 M | 3,35 | 3,51 | 0,16 |
| 7.500 | 123 M | 3,28 | 3,45 | 0,16 |
| 9.000 | 147 M | 3,19 | 3,39 | 0,20 |
| 10.500 | 172 M | 3,14 | 3,33 | 0,18 |
| 12.000 | 197 M | 3,08 | 3,32 | 0,23 |
| 13.500 | 221 M | 3,06 | 3,29 | 0,22 |
| 14.500 | 238 M | 3,05 | **3,26** (el mejor) | 0,21 |
| 15.000 | 246 M | 3,04 | 3,29 | 0,25 |

El registro completo, con un punto cada 500 pasos, está en [`portfolio/metricas/entrenamiento.jsonl`](portfolio/metricas/entrenamiento.jsonl).

**Cómo leer la tabla:**
- **Casi todo se aprende al principio.** En los primeros 500 pasos (unos minutos) el error baja de 9 a 4,7. Los 14.500 pasos restantes afinan de 4,7 a 3,3.
- **El error de examen no subió nunca**, pero en los últimos ~1.500 pasos casi no se movió. El modelo ha llegado a su límite con este texto y este tamaño.
- **La diferencia entre los dos errores creció poco a poco**, de 0,04 a 0,25. Es el primer síntoma de memorizar: el modelo va un poco mejor con el texto que ya ha visto. Todavía no hace daño, pero avisa de que entrenar más tiempo con el mismo texto no ayudaría.

### Cómo cambió lo que escribe

Mismos 5 comienzos y mismo sorteo en cada momento (temperatura 0,8, semilla fija, 40 trozos). Lo único que cambia es el entrenamiento.

**Paso 0: sin entrenar.** Trozos reales del vocabulario, puestos al azar.
- La ciudad de toneladas acad Rich Pu floresuse celebró leyesinta fuer asesinatotoreseas dichoerial jugadores...
- El río localidades sig técnicas Madrid mañana Pla Sw En tren Sor futuroformeonces za Madridond...
- En el año 1950, abierta pasar eleccionesiva comicalgan C Hol mil comun nie cursos notablevel...
- La especiePos� evalu monedas Stu reales cy relacionolina marcavo po � candida46 2003 Lig dinero...
- El partido políticoimiento origenamos Win identidadukóvenesúismos Pero quedaron oriental torneo hierro...

**Paso 500: unos minutos de entrenamiento.** Palabras reales y trozos de frase, pero sin sentido de conjunto.
- La ciudad de la isla, formado por el cual se introducen en la capital del que se reunían la ciudad. El condado era de $27, 25.000 habitantes y 50 familias posteriores, los 5,
- El río Pinírez de Torelro de la C. Se han sido impurado un ritmo y la simulsión en las hermanas, como sotan en el río Gastemi
- En el año 1950, cuando el año siguiente, al año siguiente, hizo un nuevo título por el primer puesto de la serie de protagonizar la salida del movimiento, donde se trasladó a la primera temporada cuya época.
- La especie es un parque de las colonias. Se encuentran en un poo de la zona, en los facenosos y se apunganos. Por el municipio es tanídante de
- El partido político de origen español, la Comisión del Congreso de las elecciones de aquel año 2004. En el Partido Comunista Obra de la Sportación de las elecciones municipales y el Congreso de Justicia que resultado

**Paso 3.000.** Frases casi correctas, y cada comienzo ya lleva a su tema (especies → agua y machos; 1950 → fútbol).
- La ciudad de la isla, es un edificio histórico de la ciudad en la región. Se encuentra situado en la ciudad de Luchaia, España. Se ubicaba en la orilla derecha del condado de Mar
- El río Foundation (It's Environ), con el nombre de La Hermandad del Arte y la Javitana en las costas del Montás tarde.
- En el año 1950, cuando el equipo de su equipo fue CV militó en el estadio, tras la victoria de la temporada 1949-70 de la Liga, donde se trasladó a la Liga de la Liga de Fútbol de
- La especie donde se encuentra en las zonas húmedas, y en un popósitos de agua dulce con el macho, la cual se eleva desde el nivel de agua al aire en el océano
- El partido político de origen español es la única del partido electoral de carácter parlamentario en la que se produce el partido Obrero de Fórmula 1 que ejerce la nueva coalición como el diputado de la Unión Nacional

**Paso 15.000: final.** Gramática correcta y estilo de enciclopedia. Los datos son inventados.
- La ciudad de Ghershed fue una ciudad en el óblast de Kirsk, en Rusia, centro administrativo del raión homónimo. Es importante como centro administrativo del raión hom
- El río no tiene ninguna versión de ciertas características usadas para la navegación. La navegación del río es un río de solar en el mundo, y en algunas palabras en inglés es el río Nogu
- En el año 1950, cuando el general de la Armada fue rechazado por la Armada y por las autoridades, Montes de Buenos Aires, decide trasladarse a la reserva a Buenos Aires como parte del servicio de la Armada Argentina
- La especie es un pez de la familia Characidae en el orden de los Characiformes. Conocida por el río Characiformes. Es un pez de mar
- El partido político de origen español, la lucha del PSV y el triunfo electoral al gobierno de José Luis García Guzmán y Sánchez en las elecciones generales de 1936, fue elegido como el mejor candidato a la alcal

### Evaluación (etapa 6)

**Criterio:** «con 5 comienzos, al menos 3 continuaciones legibles y gramaticalmente razonables». Cuenta que la frase se entienda como español correcto, no que diga la verdad.

**Cómo se evaluó:** el modelo con mejor error de examen (paso 14.500), 3 sorteos por comienzo (`uv run scripts/probar.py`). Un comienzo aprueba si al menos 2 de sus 3 sorteos son correctos. ✓ = legible y gramatical; ✗ = no.

| Comienzo | Temperatura 0,8 | ¿Aprueba? | Temperatura 0,6 | ¿Aprueba? |
|---|---|---|---|---|
| La ciudad de | ✓ ✓ ✓ | Sí | ✓ ✓ ✓ | Sí |
| El río | ✓ ✗ ✗ | No | ✗ ✗ ✗ | No |
| En el año 1950, | ✗ ✗ ✓ | No | ✓ ✗ ✓ | Sí |
| La especie | ✗ ✓ ✗ | No | ✓ ✓ ✗ | Sí |
| El partido político | ✗ ✗ ✗ | No | ✓ ✓ ✗ | Sí |
| **Total** | | **1 de 5** | | **4 de 5** |

**Veredicto: todavía no se da por cumplido.** A temperatura 0,6 aprueba, pero no es un resultado sólido:
1. **La temperatura de 0,6 se eligió después de ver que 0,8 suspendía.** Es ajustar el examen hasta aprobar. La forma de evaluar tiene que fijarse antes de mirar los resultados.
2. **3 sorteos por comienzo son muy pocos.** Con el único sorteo fijo del registro de entrenamiento, a 0,8 habría aprobado 3 o 4 de 5. La suerte pesa demasiado.
3. **Bajar la temperatura cambia un fallo por otro:** menos frases rotas, pero más bucles («entre los ríos Tamayo y Tamayo», «en Kirk, Kirk, Kirk»).

**Fallos típicos observados:**
- Repeticiones en bucle.
- Frases bien construidas sin sentido: «uno de los mamíferos más grandes de la familia de los mamíferos».
- Palabras inventadas: «vicealdemo».
- Saltos de tema.
- Moldes de Wikipedia copiados casi literalmente: «La especie fue descrita por... y publicado en...».

**Patrón revelador:** «La ciudad de» aprueba siempre y «El río» suspende siempre. Wikipedia tiene miles de artículos de municipios casi iguales y el modelo ha aprendido ese molde. De ríos ha visto menos. **Escribe bien justo lo que más ha visto.**

**Para la próxima evaluación,** fijada antes de entrenar: temperatura 0,7, 5 sorteos por comienzo, y un comienzo aprueba con 3 de 5.

### Mejoras posibles, por impacto esperado

1. **Más texto.** Usar los 12 trozos de Wikipedia que quedan, unos 300 M trozos distintos, lo que pide Chinchilla para 13,8 M parámetros. Ataca la causa de fondo de los bucles y los moldes.
2. **Sortear mejor, sin reentrenar.**
   - **top-p:** sortear solo entre los trozos razonablemente probables. Corta las palabras inventadas.
   - **Penalización por repetir:** frena los bucles.

   Es práctica estándar en todos los modelos, aunque maquilla síntomas más que causas.
3. **Limpiar mejor el texto.** Quitar las frases con huecos de plantilla y reducir los artículos casi idénticos generados en serie.
4. **Textos de otro tipo** (clásicos de dominio público): más variedad de estilo y diálogo.
5. **Un modelo algo más grande**, pero solo después de añadir texto. Con el texto actual memorizaría antes.

**Lo que no hay que esperar a este tamaño,** ni con todas las mejoras: que diga cosas verdaderas o que mantenga el sentido durante un párrafo largo. Lo realista es que escriba frases gramaticales y coherentes dentro de cada frase.

### Qué pasó durante el entrenamiento

- **Duración real:** unas 2 horas y media, con dos velocidades muy distintas:
  - **Con la memoria de la gráfica fijada a 810 MHz** (el ajuste que tengo puesto para evitar cortes de sonido por DisplayPort): unos 550 ms por paso.
  - **En modo rendimiento** (memoria libre): unos 45 ms por paso, **12 veces más rápido**. El entrenamiento entero habría durado unos 12 minutos.

  Un modelo pequeño como este pasa la mayor parte del tiempo moviendo datos por la memoria, no calculando. Por eso la velocidad de la memoria lo decide casi todo. Con ese ajuste, la memoria iba a unos 29 GB/s, frente a los ~760 GB/s de la tarjeta.
- **`torch.compile`** prepara el modelo antes de empezar (tarda unos 35 s) y luego lo acelera un 35 %.
- **Incidente: cierre de golpe en el paso 13.050.** Python se cerró con un *segfault* mientras leía datos del disco con `np.memmap`. No fue un fallo de la gráfica. Lo arreglé cargando los datos enteros en memoria (solo son 55 MB). Gracias a los puntos guardados cada 500 pasos, se **reanudó desde el paso 13.000** y solo se perdieron 50 pasos.

### Conclusiones

1. **Ha aprendido cómo suena el español de Wikipedia**: concordancias, tiempos verbales, puntuación y estructura de artículo («es un pez de la familia...», «centro administrativo del raión homónimo»).
2. **No ha aprendido qué es verdad.** Ghershed, Kirsk o el «río Characiformes» no existen. Un modelo de lenguaje aprende patrones de texto, no hechos; inventarse datos (*alucinar*) es la consecuencia directa. Los modelos grandes también lo hacen, aunque con más disimulo.
3. **Se le nota el texto del que viene.** Muchas frases repiten moldes muy frecuentes en la muestra: pueblos rusos, especies de peces, fútbol, elecciones. Con solo un trozo de Wikipedia, ha visto poca variedad.
4. **El límite ahora es el texto, no el tiempo.** El error de examen se estancó y la distancia con el de entrenamiento crece. Según la regla práctica de Chinchilla (unos 20 trozos de texto por parámetro), este modelo pediría unos 280 M trozos *distintos*, y tenía 25 M vistos 10 veces.
5. **La velocidad depende de la memoria de la gráfica más que de su potencia de cálculo.**

### Qué probar después

- **Más texto de Wikipedia:** quedan 12 trozos sin usar. Es la mejora más directa según la conclusión 4.
- **Otros textos, no solo Wikipedia:** por ejemplo, clásicos en español de dominio público (era la idea original del diseño). Darían otro estilo, más narrativo y con diálogo. En esta muestra casi no hay preguntas ni exclamaciones: «¿» y «¡» ni siquiera llegaron a ser un trozo propio del tokenizador. Mezclar fuentes debería dar un modelo menos «enciclopédico».
- **Comparar cada nuevo entrenamiento con este**, usando los mismos 5 comienzos y el mismo examen, y añadirlo aquí como «Entrenamiento 2».

---

## Ayudas al sorteo: top-p y penalización (2026-12-01)

**Qué son.** El modelo da una probabilidad a cada uno de los 8.000 trozos, y luego se sortea entre ellos. Dos técnicas habituales mejoran ese sorteo sin reentrenar:
- **Top-p:** se sortea solo entre los trozos más probables que suman el p % (aquí, el 90 %). Corta la «cola» de trozos improbables.
- **Penalización por repetir** (artículo CTRL, 2019): baja la puntuación de los trozos que ya han salido (aquí, factor 1,2). Frena los bucles.

**Por qué hacían falta**, mirando las probabilidades reales del modelo 1:
- Tras «...el primer vice», el modelo daba un **94,8 % a «presidente»**, pero el sorteo eligió «al» (1,4 %) y salió «vicealdemo». El modelo sabía la respuesta y la perdió por mala suerte. Tras «La ciudad de», los 7.889 trozos menos probables suman casi un 10 %: en 40 trozos, casi seguro que alguna vez toca uno de ellos.
- Tras «entre los ríos Tamayo y», el modelo daba un **66 % a volver a escribir «Tamayo»**. El bucle no es mala suerte: el modelo cree de verdad que toca repetir.

**Método,** fijado antes de ver resultados: temperatura 0,7, 5 sorteos por comienzo (misma semilla), y un comienzo aprueba con 3 de 5. Los valores (0,9 y 1,2) también se fijaron antes. Un sorteo es correcto (✓) si la gramática es correcta y cada frase dice algo comprensible, aunque sea falso. Es incorrecto si hay bucles, gramática rota, palabras inventadas o frases sin sentido o sin verbo principal. Los textos completos están en `portfolio/metricas/evaluacion1_*.txt`.

**Resultado con el modelo 1** (sorteos correctos de cada 5):

| Comienzo | A. Sin ayudas | B. Solo top-p | C. Top-p y penalización |
|---|---|---|---|
| La ciudad de | 4 | 3 | 5 |
| El río | 2 | **0** | 4 |
| En el año 1950, | 5 | 5 | 4 |
| La especie | 2 | 4 | 4 |
| El partido político | 2 | 2 | 1 |
| **Comienzos aprobados** | **2 de 5** | 3 de 5 | **4 de 5** |

**Qué se aprendió:**
- **Top-p solo empeora los bucles** («El río», de 2 a 0). La cola que corta era justo la que, por casualidad, rompía a veces el bucle. Sí arregla las palabras raras.
- **La penalización es la que rompe los bucles** («El río», de 0 a 4) y casi no daña la gramática. El único daño visto es una abreviatura destrozada («m s. n. m.s.n.m»).
- **Ninguna ayuda hace al modelo más listo.** Solo elige mejor entre lo que ya sabe. «El partido político» suspende con las tres.
- Desde aquí, cada modelo tiene **dos notas**: **sin ayudas**, para comparar modelos con justicia, y **con ayudas**, que es la del criterio y la que usa la demo.

---

## Entrenamiento 2 (2026-12-01)

**En una frase:** el mismo modelo y el mismo trabajo que el entrenamiento 1, pero con texto nuevo en cada paso en vez de releer el mismo 10 veces. Generaliza mejor, pero no escribe mejor.

### Qué cambió

- **Texto:** los 13 trozos de Wikipedia en español (1,84 M artículos), menos el trozo 4, que se deja fuera para no ver el examen. Se preparan con `scripts/preparar_corpus.py`.
- **Limpieza nueva:**
  - **Fuera las líneas con huecos de plantilla** (277.643), por ejemplo «edificado entre el y .». Son lo que queda cuando la copia de Wikipedia pierde las fechas y cifras.
  - **Límite a los artículos hechos en serie con el mismo molde:** como mucho ~120 de cada molde. Se quitaron 59.379. Los moldes más repetidos eran «X municipio de X (en inglés...)» (13.238), «X es una ciudad ubicada en el condado de X» (5.497) y «X es un asteroide...» (1.332).
- **Resultado:** 1.093.139 artículos, 4,2 GB y **1.117 M trozos** (45 veces más que el entrenamiento 1).
- **Igual que el 1:** el modelo, el tokenizador (para que los errores se puedan comparar), los 15.000 pasos y el examen (`val.bin`).
- **Duración:** 12 minutos en modo rendimiento.

### Cómo bajó el error

| Paso | Trozos vistos | Entrenamiento | Examen |
|---|---|---|---|
| 0 | 0 M | 9,04 | 9,04 |
| 1.500 | 25 M | 4,08 | 4,07 |
| 6.000 | 98 M | 3,55 | 3,55 |
| 12.000 | 197 M | 3,33 | 3,33 |
| 15.000 | 246 M | 3,30 | 3,28 |

**Los dos errores van pegados todo el tiempo.** Cada trozo se ve una sola vez, así que no hay nada que memorizar. En el entrenamiento 1 se separaron hasta 0,25.

### El examen no era neutral

El modelo 2 sacó 3,28 en el examen, algo **peor** que el 3,26 del modelo 1. Pero los trozos de Wikipedia van por orden de creación de los artículos, y el examen sale del mismo trozo con el que aprendió el modelo 1, el de sus mismos moldes y su misma época. Al examinar a los dos en los dos tipos de texto:

| | Examen (trozo 4) | Resto de Wikipedia |
|---|---|---|
| Modelo 1 | 3,27 | 3,42 |
| Modelo 2 | 3,29 | 3,29 |

**El modelo 1 jugaba en casa.** Fuera de su trozo empeora 0,15. El modelo 2 saca lo mismo en todas partes.

### Cómo escribe

Con el mismo método: **2 de 5 sin ayudas y 3 de 5 con ayudas** (11 y 13 sorteos correctos de 25, frente a 15 y 18 del modelo 1). Solo mejora en «El partido político». Dos causas probables:
- **Le quité las «chuletas».** El modelo 1 escribía bien «La ciudad de» porque había memorizado los artículos de municipios en serie.
- **El límite real no era la variedad del texto,** sino el tamaño del modelo y el trabajo. Releer 10 veces el mismo texto resultó casi tan útil como leer texto nuevo.

---

## Entrenamiento 3 (2026-12-01)

**En una frase:** el mismo modelo y el mismo texto que el 2, pero 4 veces más trabajo (60.000 pasos, 983 M trozos casi sin repetir). Es el mejor de los tres y cumple el criterio 1.

- **Duración:** 46 minutos en modo rendimiento (unos 45 ms por paso).
- El registro está en `portfolio/metricas/entrenamiento3.jsonl`, con una evaluación cada 1.000 pasos.

### Cómo bajó el error

| Paso | Trozos vistos | Entrenamiento | Examen |
|---|---|---|---|
| 0 | 0 M | 9,04 | 9,04 |
| 1.000 | 16 M | 4,35 | 4,35 |
| 6.000 | 98 M | 3,58 | 3,58 |
| 15.000 | 246 M | 3,41 | 3,41 |
| 30.000 | 492 M | 3,30 | 3,29 |
| 50.000 | 819 M | 3,17 | 3,15 |
| 57.000 | 934 M | 3,12 | **3,11** (el mejor) |
| 60.000 | 983 M | 3,13 | 3,13 |

**Comparado con los otros dos modelos:**

| | Examen (trozo 4) | Resto de Wikipedia |
|---|---|---|
| Modelo 1 | 3,27 | 3,42 |
| Modelo 2 | 3,29 | 3,29 |
| **Modelo 3** | **3,13** | **3,13** |

**Por primera vez un modelo gana también en el examen «de casa» del modelo 1.** Para leer el error de forma intuitiva: e^error es entre cuántas opciones «duda» el modelo en cada trozo. El modelo 1 dudaba entre unas **26** en su examen y unas 30 fuera de él; el modelo 3 duda entre unas **23** en los dos.

### Cómo escribe

Sorteos correctos de cada 5, mismo método. Los textos completos están en `portfolio/metricas/evaluacion*_*.txt`.

| Comienzo | M1 sin | M2 sin | **M3 sin** | M1 con | M2 con | **M3 con** |
|---|---|---|---|---|---|---|
| La ciudad de | 4 | 2 | **4** | 5 | 3 | **3** |
| El río | 2 | 1 | **1** | 4 | 2 | **2** |
| En el año 1950, | 5 | 3 | **3** | 4 | 1 | **5** |
| La especie | 2 | 2 | **0** | 4 | 4 | **3** |
| El partido político | 2 | 3 | **4** | 1 | 3 | **4** |
| **Sorteos correctos** | 15 | 11 | **12** | 18 | 13 | **17** |
| **Comienzos aprobados** | 2 de 5 | 2 de 5 | **3 de 5 ✓** | 4 de 5 | 3 de 5 | **4 de 5 ✓** |

**Veredicto:** el modelo 3 **cumple el criterio 1**, y es el primero que lo cumple también **sin ayudas al sorteo**.

### Conclusiones de los tres entrenamientos

1. **El modelo 3 es el mejor,** según la medida más fiable: el error sobre millones de trozos.
2. **Una prueba de 25 frases es demasiado pequeña** para captar una mejora de 26 a 23 «opciones». Contando sorteos, el modelo 3 casi empata con el 1, que además tenía moldes memorizados que le daban puntos fáciles en estos comienzos (en «La especie», el modelo 3 saca 0 de 5 sin ayudas: ya no tiene la fórmula botánica memorizada). **Por eso en investigación se confía en el error y no en leer unas cuantas frases.**
3. **Corrección a la conclusión 4 del entrenamiento 1** («el límite ahora es el texto, no el tiempo»): era solo medio cierta. Al mismo trabajo, texto nuevo apenas mejoró sobre texto releído (entrenamiento 2). Lo que más ayudó fue **más trabajo con texto nuevo** (entrenamiento 3).
4. **Ahora el límite es el tamaño del modelo.** La curva se aplana al final (3,15 → 3,11 en los últimos 7.000 pasos): con 13,8 M parámetros ya ha aprovechado casi todo.
5. **Los fallos que quedan** (bucles, frases sin verbo, mezclas de tema) son de modelo pequeño, no de la fuente del texto. Wikipedia sí le da un estilo de enciclopedia que otras fuentes cambiarían.

### Qué probar después

- **Un modelo algo más grande,** con el mismo texto. Es la mejora más directa según la conclusión 4, pero choca con la demo web: hay que vigilar el peso de descarga y la velocidad.
- **Mezclar fuentes:** por ejemplo, mitad Wikipedia y mitad texto web de calidad (FineWeb-2 en español, licencia ODC-BY, gratis), más algo de libros de dominio público. Daría un español menos «enciclopédico» y con diálogo. Se mediría con el examen separado por fuente y con comienzos no enciclopédicos fijados antes de entrenar.
