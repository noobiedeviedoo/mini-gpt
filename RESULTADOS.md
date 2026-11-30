# Resultados

Qué ha salido de cada entrenamiento de mini-gpt, cómo se comportó y qué se aprendió. Las etapas del proceso están explicadas en [ETAPAS.md](ETAPAS.md).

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
