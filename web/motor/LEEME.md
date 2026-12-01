# Motor de mini-gpt para el navegador

Ejecuta el modelo entero en el navegador de quien visita la página, sin servidor ni librerías. Hace las mismas cuentas que `scripts/modelo.py`, y está comprobado contra PyTorch con `node web/motor/pruebas/prueba.mjs`.

## Archivos

| Archivo | Qué es |
|---|---|
| `tokenizador.js` | Texto ↔ números (BPE por bytes, igual que el de entrenamiento) |
| `transformador.js` | El modelo: embeddings, 6 bloques de atención y MLP, y salida. Devuelve también la atención |
| `generar.js` | Elegir el siguiente trozo (temperatura, top-p, penalización) y escribir trozo a trozo |
| `pruebas/` | Comparación con PyTorch (`referencia.json` la genera `scripts/exportar_web.py`) |
| `../modelo/` | Lo que se descarga: `pesos.bin` (27,6 MB, fp16), `modelo.json`, `tokenizador.json` (221 kB) y `evolucion.json` (errores y textos del entrenamiento cada 1.000 pasos) |

## Cómo se usa

```js
import { Tokenizador } from "./motor/tokenizador.js";
import { MiniGPT } from "./motor/transformador.js";
import { generar } from "./motor/generar.js";

const tok = await Tokenizador.cargar("modelo/tokenizador.json");
const modelo = await MiniGPT.cargar("modelo", (recibido, total) => { /* barra de progreso */ });

for await (const paso of generar(modelo, tok, "La ciudad de", {
  trozos: 40,          // cuántos trozos escribir
  temperatura: 0.7,    // < 1 más prudente, > 1 más arriesgado
  topP: 0.9,           // 1 = sin top-p
  penalizacion: 1.2,   // 1 = sin penalización por repetir
  conAtencion: true,
  // semilla: 42,      // para repetir exactamente el mismo sorteo
  // senal: controlador.signal,  // AbortSignal para parar a mitad
})) {
  paso.texto;       // todo el texto hasta ahora
  paso.ids;         // los números de todos los trozos
  paso.candidatos;  // [{id, prob, enNucleo}] los 10 trozos que se planteaba antes de elegir este
  paso.atencion;    // [capa 0..5][cabeza 0..5][j]: cuánto miraba a ids[j] al elegir este trozo
  tok.trozo(id);    // cómo se ve un trozo suelto, para enseñarlo
}
```

## Datos útiles para la página

- **Velocidad:** unos 15 ms por trozo en un ordenador de sobremesa (40 trozos ≈ 0,6 s). En un móvil, varias veces más.
- **Límite:** comienzo + continuación caben en 256 trozos. Si el comienzo es más largo, se usa su final.
- **Memoria:** unos 60 MB, porque los pesos se pasan a fp32 al cargar.
- **La carga pesa 28 MB.** Conviene enseñar el progreso y descargar el modelo una sola vez.
- **Valores por defecto recomendados** (los evaluados en `RESULTADOS.md`): temperatura 0,7, top-p 0,9 y penalización 1,2.
- **Mapa de atención:** hay 6 capas × 6 cabezas. Una vista sencilla es la media de las cabezas de una capa, con un selector de capa.
- **Evolución:** `evolucion.json` es una lista de `{paso, trozos_vistos, loss_train, loss_val, textos: {comienzo: texto}}`, del paso 0 (sin entrenar) al 60.000.

> **Ojo con los nombres de archivo:** no llamar `gpt.js` a ningún script. Es el nombre del script de anuncios de Google (Google Publisher Tag), y los bloqueadores de anuncios lo bloquean por nombre: la demo se quedaba en negro.
