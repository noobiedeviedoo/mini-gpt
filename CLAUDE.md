# mini-gpt: normas para Claude

Modelo de lenguaje pequeño entrenado desde cero en español, para mi portfolio de IA. El objetivo es **aprender** cómo funciona un LLM por dentro y poder demostrarlo.

## Al empezar una sesión

Si digo «prosigue con la tarea pendiente» o algo parecido, lee primero estos archivos, en este orden, y no me vuelvas a preguntar lo que ya está decidido en ellos:

1. **`PROYECTO.md`**: qué es, alcance, criterios de terminado, **decisiones** (con fecha), fases y **siguiente tarea**. Es la fuente de verdad.
2. **`portfolio/bitacora.md`**: qué se hizo en cada sesión, los problemas y el apartado **«Punto de partida para la próxima sesión»** de la última entrada.
3. **`RESULTADOS.md`**: los resultados de cada entrenamiento, la evaluación y las mejoras pendientes, ordenadas por impacto.
4. **`ETAPAS.md`**: las 8 etapas del proceso y por qué hace falta cada una.

Después, resúmeme en pocas líneas dónde estamos y qué toca, y sigue con la siguiente tarea de `PROYECTO.md`.

## Cómo trabajar conmigo

- **Primero entender, luego hacer.** Antes de cada etapa o paso nuevo, explícame qué es y por qué, en lenguaje sencillo. Si hay opciones, mídelas con datos reales y enséñamelas; decido yo. Si pregunto un concepto, contéstalo a fondo antes de seguir.
- **Juzgar resultados:** cuando haya que evaluar el modelo, júzgalo tú, de la forma más honesta posible, y explica qué lo mejoraría. Fija la forma de evaluar **antes** de ver los resultados.
- **No guardar nada a mitad de sesión.** Ni commits ni push hasta cerrar la sesión. Escribir archivos sí, cuando lo pida la tarea.
  - **Excepción: las ramas de la fábrica** (`fabrica/...`). Ahí la fábrica (constructor y scripts `fabrica-*`) hace los commits que necesite en cualquier momento. La norma sigue valiendo para `main` y para el trabajo fuera de la fábrica.
- **Al cerrar la sesión** (la skill `/cerrar-sesion` aún no existe, así que se hace a mano):
  - añadir una entrada a `portfolio/bitacora.md`, con «Qué hay que entender de esto» y «Punto de partida para la próxima sesión»;
  - actualizar `PROYECTO.md` (decisiones con fecha, fases, siguiente tarea) y `RESULTADOS.md` si hubo entrenamiento o evaluación;
  - comprobar con `fabrica-validar-proyecto PROYECTO.md`;
  - commit y push.
- **Todo en español:** código (nombres incluidos), comentarios y documentación. Frases cortas.
- **No lanzar entrenamientos largos** sin decírmelo antes.

## Detalles técnicos que no hay que redescubrir

- **Entorno:** Python 3.12 con `uv` (`uv run scripts/...`; para dependencias, `uv add`). PyTorch con CUDA.
- **Gráfica:** RTX 3080 (10 GB).
  - En el día a día, su memoria está fijada a 810 MHz (servicio `nvidia-memoria-minima`, para evitar cortes de sonido). Así, entrenar va a unos 550 ms por paso.
  - Con **Super+G** (modo rendimiento) va a unos **45 ms por paso**: el entrenamiento 3 (60.000 pasos) duró 46 min. Pídeme que lo pulse antes de entrenar. Se sabe en qué modo está con `nvidia-smi --query-gpu=clocks.mem --format=csv`: 810 MHz es el modo normal.
  - Cambiar de modo coincidió una vez con un cuelgue de la gráfica (BAR1, Resizable BAR desactivado), así que no lo cambies tú.
- **Lanzar un entrenamiento desacoplado de la sesión:**
  `PYTHONUNBUFFERED=1 setsid nohup uv run scripts/entrenar.py > datos/entrenamiento.log 2>&1 < /dev/null &`
  - Sin `PYTHONUNBUFFERED=1`, el registro sale vacío.
  - Para pararlo, no uses `pkill -f` con un patrón que aparezca en tu propio comando, porque se mata a sí mismo. Usa `pgrep` y luego `kill <pid>`.
  - Para continuar desde el último punto guardado: `--reanudar`.
- **Datos:** los `.bin` se cargan enteros en memoria con `np.fromfile`. Con `np.memmap` hubo un *segfault*.
- **La carpeta `datos/` está fuera de git**, por tamaño:
  - **Entrenamiento 1:** `muestra.txt`, `tokenizador.json`, `train.bin`/`val.bin` y `puntos/`. Se regenera con `preparar_muestra.py` → `entrenar_tokenizador.py` → `preparar_datos.py` → `entrenar.py`.
  - **Entrenamientos 2 y 3:** `crudo/` (los 13 trozos de Wikipedia, 3,3 GB), `corpus.txt` (4,2 GB), `train2.bin` (2,2 GB), `puntos2/` y `puntos3/`. Se regenera con `preparar_corpus.py` → `preparar_datos.py --entrada corpus.txt --train train2.bin --examen 0`.
  - **El examen de todos es `val.bin`** (trozo 4). Por eso `preparar_corpus.py` deja fuera el trozo 4.
  - **El mismo tokenizador para todos,** para que los errores sean comparables. Si se cambia, los errores dejan de serlo.
- **El registro de cada entrenamiento** (errores y textos cada 500 pasos) va a `portfolio/metricas/`, que sí está en git. Para un entrenamiento nuevo, usa otro archivo (`--metricas`) y otra carpeta de puntos (`--puntos`), para no pisar el anterior.
- **Modelo bueno:** el del entrenamiento 3, `datos/puntos3/mejor.pt`.
- **Probar un modelo:** `uv run scripts/probar.py --puntos puntos3` (los 5 comienzos fijos, 5 sorteos, temperatura 0,7, top-p 0,9 y penalización 1,2). Sin ayudas: `--top-p 1 --penalizacion 1`. Al evaluar, dar siempre las dos notas y guardar los textos en `portfolio/metricas/evaluacionN_*.txt`.
- **Comparar modelos por el error:** examinarlos con `val.bin` y con un trozo de `train2.bin`. El examen solo favorece al modelo 1, porque sale de su mismo trozo de Wikipedia.
- **Demo web:**
  - `uv run scripts/exportar_web.py` saca el modelo a `web/modelo/` (pesos fp16, tokenizador, evolución) y crea los casos de prueba.
  - El motor en JavaScript está en `web/motor/` (ver su `LEEME.md`). Se comprueba contra PyTorch con `node web/motor/pruebas/prueba.mjs`.
  - Si se cambia el modelo, hay que volver a exportar y a pasar la prueba.
  - La página la construye la fábrica (`/fabrica:encargo`, que solo arranca el usuario); la fábrica trabaja con sus propias ramas y commits.
  - **Encargo en curso:** `001-demo-web` (rama `fabrica/001-demo-web`). Componente `<mini-gpt-demo>` en `web/demo/` y página mínima en `web/index.html`. Se publica en GitHub Pages con `.github/workflows/pages.yml` al pasar a `main` (`/fabrica:publicar`, que solo da el usuario).
  - **Mientras haya un encargo abierto, todo se guarda en su rama**, también la documentación de cierre de sesión: si `main` avanza por su cuenta, `fabrica-publicar` se niega. La rama se sube con `fabrica-subir`; un hook bloquea el `git push` a mano, e incluso cualquier comando cuyo texto contenga esa palabra.
  - **Nunca llamar `gpt.js` a un script:** los bloqueadores de anuncios lo bloquean (es el script de anuncios de Google) y la demo se queda en negro.
  - **Para ver la demo en local,** sirve `web/` sin caché (cabecera `Cache-Control: no-store`), o el navegador mezcla archivos viejos y nuevos. Si el usuario dice que no ve nada, pídele la consola del navegador (F12) antes de suponer la causa.
- **`portfolio/`** es lo que leerá la web del portfolio: `ficha.json`, `bitacora.md` y `metricas/`. El repo es público y lleva el tema `portfolio` en GitHub.
