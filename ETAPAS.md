# Etapas para entrenar un modelo de lenguaje

Qué pasos hay para entrenar mini-gpt desde cero y por qué hace falta cada uno.

## La idea de fondo

Un modelo de lenguaje hace una sola cosa: **dado un texto, adivina qué viene después**. Para generar, repite ese paso una y otra vez: adivina un trozo, lo añade al texto y vuelve a adivinar.

Entrenarlo es enseñarle a adivinar bien. Se le da muchísimo texto, se le tapa lo que viene después, se le deja adivinar y se le corrige un poco cada vez que falla. Al principio adivina al azar. Tras millones de correcciones ha aprendido palabras, gramática y algo de sentido.

Todas las etapas sirven para hacer posible ese «adivinar y corregir».

## Las etapas

### 1. Reunir el texto
- **Qué:** juntar el texto del que aprenderá el modelo.
- **Por qué:** el modelo solo sabe lo que ha leído. Si el texto tiene basura, aprende basura. Por eso hay que limpiarlo.
- **En este proyecto:** `scripts/preparar_muestra.py` descarga un trozo de Wikipedia en español y deja 100 MB de texto limpio en `datos/muestra.txt`.

### 2. Trocear el texto (el «tokenizador»)
- **Qué:** el modelo no entiende letras, solo números. Hay que cortar el texto en trozos («tokens») y dar un número a cada trozo distinto.
- **Opciones:**
  - **Por letras:** unos 100 trozos distintos. Es muy sencillo, pero las frases quedan larguísimas en trozos y al modelo le cuesta ver lejos.
  - **Por palabras:** cientos de miles de trozos distintos, y el modelo no sabe qué hacer con una palabra que no ha visto nunca.
  - **Por trozos de palabra (BPE, lo que usa GPT):** un punto medio. Las partes frecuentes («ción», «mente», «el ») se quedan juntas, y lo raro se parte en piezas pequeñas.
- **Por qué importa:** esta decisión marca el tamaño del modelo, cuánto texto «ve» de golpe y qué tal escribe. También decide qué se hace con los caracteres raros: la muestra tiene casi 3.000 distintos, entre ellos letras chinas, cirílicas y emojis.

### 3. Convertir todo a números y apartar un examen
- **Qué:** pasar el texto entero a números con el tokenizador. Luego se aparta un 10 % que el modelo **nunca** verá al entrenar.
- **Por qué:** ese 10 % es el examen. Si acierta en texto que no ha visto, ha aprendido. Si solo acierta en el que ha visto, ha memorizado.

### 4. Construir el modelo (la «arquitectura»)
- **Qué:** montar con PyTorch la estructura que usan todos los GPT, llamada *Transformer*. Tiene tres piezas principales:
  - **Embeddings:** cada trozo se convierte en una lista de números que representa su significado.
  - **Atención:** cada trozo «mira» a los anteriores y decide cuáles importan. Por ejemplo, en «la casa que compré es *roja*», «roja» va en femenino por «casa». Es la pieza clave de los modelos de lenguaje.
  - **Salida:** para cada trozo posible, la probabilidad de que sea el siguiente.
- **Por qué pequeño:** la idea es tener entre 10 y 20 millones de «parámetros», que son los números que se ajustan al aprender. GPT-3 tiene 175.000 millones. Con este tamaño se puede entrenar en menos de 24 horas y el modelo funciona en una web.

### 5. Entrenar
- **Qué:** un bucle que se repite miles de veces:
  1. Coger un trozo de texto.
  2. El modelo adivina el siguiente trozo en cada posición.
  3. Se mide cuánto se ha equivocado. Ese número se llama *loss* («pérdida»).
  4. Se ajustan un poquito todos los parámetros para que se equivoque menos.
- **Por qué así:** nadie programa la gramática a mano. Sale sola de corregir millones de errores pequeños.
- **Qué se decide aquí:** cuánto se corrige en cada paso (*learning rate*) y cuánto texto se le da de golpe (*batch*). Además, el progreso se guarda cada cierto tiempo (*checkpoints*). Así, si se corta, no se empieza de cero, y no hace falta estar delante mientras entrena.

### 6. Evaluar
- **Qué:** tres pruebas:
  - Mirar si la *loss* del examen baja.
  - Comprobar que el modelo no memoriza: la *loss* del examen no debe ir mucho peor que la del entrenamiento.
  - Lo que de verdad cuenta: darle 5 comienzos de prueba y leer qué escribe.
- **Por qué:** es el primer criterio de «terminado» del proyecto.

### 7. Ajustar y repetir
- **Qué:** si escribe mal, se cambia algo y se vuelve a entrenar: más texto, un modelo más grande, más tiempo u otro troceo.
- **Por qué:** nadie acierta a la primera. Comparar el antes y el después es lo que más se aprende, y luce en el portfolio.

### 8. Llevarlo a la web
- **Qué:** exportar el modelo a un formato que funcione en el navegador y montar la demo.
- **Por qué:** es el segundo criterio de «terminado». Que corra en el navegador de quien lo visita es gratis, y además deja enseñar cómo funciona por dentro: las probabilidades de cada trozo y la atención.
- **En este proyecto:** `scripts/exportar_web.py` saca los pesos en media precisión (27,6 MB), y `web/motor/` repite en JavaScript las cuentas del modelo, comprobadas contra PyTorch.

## Lo que hacen los modelos grandes y aquí no

Un modelo como ChatGPT pasa después por dos etapas más:
- Le enseñan a seguir instrucciones con ejemplos de preguntas y respuestas (*fine-tuning*).
- Le enseñan a responder como la gente prefiere, a partir de valoraciones de personas (*RLHF*).

Eso es lo que lo convierte en un chat, y en este proyecto queda fuera a propósito. Aquí se hace el corazón del proceso: el modelo que solo continúa texto. Ese es el **preentrenamiento**, y es la base de todo lo demás.

## Cómo encaja con las fases de PROYECTO.md

| Fase en PROYECTO.md | Etapas |
|---|---|
| Preparar los textos | 1, 2 y 3 |
| Entrenar el modelo | 4 y 5 |
| Probarlo y ajustar | 6 y 7 |
| Demo web | 8 |

## Para aprender más

- Andrej Karpathy, *«Let's build GPT: from scratch, in code, spelled out»* (vídeo en YouTube). Hace estas mismas etapas, en este orden.
