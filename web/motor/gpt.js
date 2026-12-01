// El modelo mini-gpt en JavaScript: las mismas cuentas que scripts/modelo.py,
// para ejecutarlo en el navegador sin servidor ni librerías.
//
// Procesa los trozos de uno en uno y guarda las claves y valores de la atención
// de los trozos anteriores ("caché KV"): así, para cada trozo nuevo solo se
// calcula lo suyo, en vez de repetir todo el texto.

// --- Conversión de media precisión (fp16) a número normal (fp32), con tabla ---
const TABLA_FP16 = (() => {
  const tabla = new Float32Array(65536);
  for (let h = 0; h < 65536; h++) {
    const signo = h & 0x8000 ? -1 : 1;
    const exponente = (h >> 10) & 0x1f;
    const mantisa = h & 0x3ff;
    let valor;
    if (exponente === 0) valor = mantisa * 2 ** -24;
    else if (exponente === 31) valor = mantisa ? NaN : Infinity;
    else valor = (1 + mantisa / 1024) * 2 ** (exponente - 15);
    tabla[h] = signo * valor;
  }
  return tabla;
})();

// Función de error, para la GELU exacta de PyTorch (error < 1,2e-7).
function erf(x) {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z - 1.26551223 +
        t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
        t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? 1 - r : r - 1;
}

// y = W·x + b, con W guardada por filas (salidas × entradas), como en PyTorch.
function lineal(salida, x, W, b, nSalidas, nEntradas) {
  for (let o = 0; o < nSalidas; o++) {
    let suma = b ? b[o] : 0;
    const fila = o * nEntradas;
    for (let i = 0; i < nEntradas; i++) suma += W[fila + i] * x[i];
    salida[o] = suma;
  }
}

function normaCapa(salida, x, peso, sesgo, n) {
  let media = 0;
  for (let i = 0; i < n; i++) media += x[i];
  media /= n;
  let varianza = 0;
  for (let i = 0; i < n; i++) varianza += (x[i] - media) ** 2;
  const escala = 1 / Math.sqrt(varianza / n + 1e-5);
  for (let i = 0; i < n; i++) salida[i] = (x[i] - media) * escala * peso[i] + sesgo[i];
}

export class MiniGPT {
  /**
   * @param {{config: object, parametros: Object<string, {forma: number[], inicio: number}>}} indice
   * @param {ArrayBuffer} pesosFp16
   */
  constructor(indice, pesosFp16) {
    const c = indice.config;
    this.config = c;
    const crudos = new Uint16Array(pesosFp16);
    const p = {};
    for (const [nombre, { forma, inicio }] of Object.entries(indice.parametros)) {
      const n = forma.reduce((a, b) => a * b, 1);
      const valores = new Float32Array(n);
      for (let i = 0; i < n; i++) valores[i] = TABLA_FP16[crudos[inicio + i]];
      p[nombre] = valores;
    }
    this.p = p;
    this.capas = [];
    for (let l = 0; l < c.n_capas; l++) {
      const k = (s) => p[`bloques.${l}.${s}`];
      this.capas.push({
        norma1: [k("norma1.weight"), k("norma1.bias")],
        qkv: [k("atencion.qkv.weight"), k("atencion.qkv.bias")],
        proyeccion: [k("atencion.proyeccion.weight"), k("atencion.proyeccion.bias")],
        norma2: [k("norma2.weight"), k("norma2.bias")],
        mlp1: [k("mlp.red.0.weight"), k("mlp.red.0.bias")],
        mlp2: [k("mlp.red.2.weight"), k("mlp.red.2.bias")],
      });
    }
    const C = c.n_embd;
    // Memoria de trabajo, reutilizada en cada paso.
    this.tmp = {
      x: new Float32Array(C), n: new Float32Array(C), qkv: new Float32Array(3 * C),
      att: new Float32Array(C), proy: new Float32Array(C), h: new Float32Array(4 * C),
      puntos: new Float32Array(c.contexto),
    };
  }

  /** Carga modelo.json y pesos.bin desde una carpeta de la web. */
  static async cargar(urlBase, alProgresar) {
    const indice = await (await fetch(`${urlBase}/modelo.json`)).json();
    const respuesta = await fetch(`${urlBase}/pesos.bin`);
    if (!respuesta.ok) throw new Error(`No se pudieron cargar los pesos: ${respuesta.status}`);
    const total = Number(respuesta.headers.get("content-length")) || 0;
    if (!alProgresar || !respuesta.body) return new MiniGPT(indice, await respuesta.arrayBuffer());
    const lector = respuesta.body.getReader();
    const partes = [];
    let recibido = 0;
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      partes.push(value);
      recibido += value.length;
      alProgresar(recibido, total);
    }
    const todo = new Uint8Array(recibido);
    let pos = 0;
    for (const parte of partes) {
      todo.set(parte, pos);
      pos += parte.length;
    }
    return new MiniGPT(indice, todo.buffer);
  }

  /** Una sesión guarda la memoria (caché KV) de un texto que se va alargando. */
  nuevaSesion() {
    const { n_capas, contexto, n_embd } = this.config;
    return {
      posicion: 0,
      claves: Array.from({ length: n_capas }, () => new Float32Array(contexto * n_embd)),
      valores: Array.from({ length: n_capas }, () => new Float32Array(contexto * n_embd)),
    };
  }

  /**
   * Procesa un trozo más del texto.
   * @returns {{puntuaciones: Float32Array, atencion: Float32Array[][] | null}}
   *   puntuaciones: una por cada trozo posible (antes de convertir en probabilidades).
   *   atencion[capa][cabeza][j]: cuánto mira este trozo al trozo j (suma 1).
   */
  paso(sesion, id, { conAtencion = false } = {}) {
    const { n_embd: C, n_cabezas: H, contexto, vocab } = this.config;
    const t = sesion.posicion;
    if (t >= contexto) throw new Error(`El texto supera ${contexto} trozos`);
    const D = C / H;
    const escala = 1 / Math.sqrt(D);
    const { x, n, qkv, att, proy, h, puntos } = this.tmp;
    const embT = this.p["emb_trozo.weight"];
    const embP = this.p["emb_posicion.weight"];
    for (let i = 0; i < C; i++) x[i] = embT[id * C + i] + embP[t * C + i];

    const atencion = conAtencion ? [] : null;
    for (let l = 0; l < this.capas.length; l++) {
      const capa = this.capas[l];
      // 1. Atención
      normaCapa(n, x, capa.norma1[0], capa.norma1[1], C);
      lineal(qkv, n, capa.qkv[0], capa.qkv[1], 3 * C, C);
      const K = sesion.claves[l];
      const V = sesion.valores[l];
      K.set(qkv.subarray(C, 2 * C), t * C);
      V.set(qkv.subarray(2 * C, 3 * C), t * C);
      const cabezas = conAtencion ? [] : null;
      for (let cab = 0; cab < H; cab++) {
        const desde = cab * D;
        let maximo = -Infinity;
        for (let j = 0; j <= t; j++) {
          let s = 0;
          for (let d = 0; d < D; d++) s += qkv[desde + d] * K[j * C + desde + d];
          s *= escala;
          puntos[j] = s;
          if (s > maximo) maximo = s;
        }
        let total = 0;
        for (let j = 0; j <= t; j++) {
          puntos[j] = Math.exp(puntos[j] - maximo);
          total += puntos[j];
        }
        for (let d = 0; d < D; d++) att[desde + d] = 0;
        for (let j = 0; j <= t; j++) {
          const peso = puntos[j] / total;
          puntos[j] = peso;
          for (let d = 0; d < D; d++) att[desde + d] += peso * V[j * C + desde + d];
        }
        if (conAtencion) cabezas.push(puntos.slice(0, t + 1));
      }
      if (conAtencion) atencion.push(cabezas);
      lineal(proy, att, capa.proyeccion[0], capa.proyeccion[1], C, C);
      for (let i = 0; i < C; i++) x[i] += proy[i];

      // 2. MLP
      normaCapa(n, x, capa.norma2[0], capa.norma2[1], C);
      lineal(h, n, capa.mlp1[0], capa.mlp1[1], 4 * C, C);
      for (let i = 0; i < 4 * C; i++) h[i] = 0.5 * h[i] * (1 + erf(h[i] / Math.SQRT2));
      lineal(proy, h, capa.mlp2[0], capa.mlp2[1], C, 4 * C);
      for (let i = 0; i < C; i++) x[i] += proy[i];
    }

    // 3. Salida: misma tabla que los embeddings
    normaCapa(n, x, this.p["norma_final.weight"], this.p["norma_final.bias"], C);
    const puntuaciones = new Float32Array(vocab);
    lineal(puntuaciones, n, embT, null, vocab, C);
    sesion.posicion++;
    return { puntuaciones, atencion };
  }
}
