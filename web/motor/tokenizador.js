// Tokenizador BPE por bytes, igual que el de entrenamiento (librería `tokenizers`,
// pre-tokenizador ByteLevel de GPT-2). Convierte texto en números y al revés.
//
// Pasos para trocear un texto:
//   1. Se separan los trozos especiales (<|fin|>).
//   2. Se parte en "palabras" con la expresión regular de GPT-2 (el espacio va
//      pegado delante de la palabra: " casa").
//   3. Cada palabra se pasa a bytes UTF-8 y cada byte a un carácter visible
//      (el "disfraz": el espacio es "Ġ", la "ó" son "Ã³").
//   4. Se aplican las fusiones BPE en el orden en que se aprendieron.

const PALABRAS =
  /'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu;

// Tabla byte -> carácter visible de GPT-2.
function tablaBytes() {
  const visibles = [];
  for (let b = 33; b <= 126; b++) visibles.push(b);
  for (let b = 161; b <= 172; b++) visibles.push(b);
  for (let b = 174; b <= 255; b++) visibles.push(b);
  const aCaracter = new Array(256);
  const aByte = new Map();
  let extra = 0;
  for (let b = 0; b < 256; b++) {
    const codigo = visibles.includes(b) ? b : 256 + extra++;
    aCaracter[b] = String.fromCharCode(codigo);
    aByte.set(aCaracter[b], b);
  }
  return { aCaracter, aByte };
}

export class Tokenizador {
  /** @param {{vocab: Object<string, number>, fusiones: string[], especiales: Object<string, number>}} datos */
  constructor(datos) {
    this.vocab = new Map(Object.entries(datos.vocab));
    this.inverso = [];
    for (const [trozo, id] of this.vocab) this.inverso[id] = trozo;
    this.rango = new Map(datos.fusiones.map((f, i) => [f, i]));
    this.especiales = new Map(Object.entries(datos.especiales));
    for (const [trozo, id] of this.especiales) this.inverso[id] = trozo;
    const { aCaracter, aByte } = tablaBytes();
    this.aCaracter = aCaracter;
    this.aByte = aByte;
    this.cache = new Map();
    this.codificadorUtf8 = new TextEncoder();
    this.idFin = this.especiales.get("<|fin|>");
  }

  static async cargar(url) {
    const respuesta = await fetch(url);
    if (!respuesta.ok) throw new Error(`No se pudo cargar el tokenizador: ${respuesta.status}`);
    return new Tokenizador(await respuesta.json());
  }

  get tamano() {
    return this.inverso.length;
  }

  /** Aplica las fusiones BPE a una palabra ya "disfrazada". */
  bpe(palabra) {
    const guardado = this.cache.get(palabra);
    if (guardado) return guardado;
    let piezas = Array.from(palabra);
    while (piezas.length > 1) {
      let mejor = -1;
      let mejorRango = Infinity;
      for (let i = 0; i < piezas.length - 1; i++) {
        const r = this.rango.get(piezas[i] + " " + piezas[i + 1]);
        if (r !== undefined && r < mejorRango) {
          mejorRango = r;
          mejor = i;
        }
      }
      if (mejor < 0) break;
      const unida = piezas[mejor] + piezas[mejor + 1];
      const nuevas = [];
      for (let i = 0; i < piezas.length; i++) {
        // Se funden todas las apariciones de esa pareja, de izquierda a derecha.
        if (i < piezas.length - 1 && piezas[i] + piezas[i + 1] === unida &&
            this.rango.get(piezas[i] + " " + piezas[i + 1]) === mejorRango) {
          nuevas.push(unida);
          i++;
        } else {
          nuevas.push(piezas[i]);
        }
      }
      piezas = nuevas;
    }
    const ids = piezas.map((p) => this.vocab.get(p));
    if (this.cache.size < 50000) this.cache.set(palabra, ids);
    return ids;
  }

  /** Texto -> lista de números. */
  codificar(texto) {
    const ids = [];
    const nombres = [...this.especiales.keys()].map((s) => s.replace(/[|]/g, "\\|"));
    const partes = nombres.length ? texto.split(new RegExp(`(${nombres.join("|")})`)) : [texto];
    for (const parte of partes) {
      if (!parte) continue;
      if (this.especiales.has(parte)) {
        ids.push(this.especiales.get(parte));
        continue;
      }
      for (const [palabra] of parte.matchAll(PALABRAS)) {
        let disfrazada = "";
        for (const b of this.codificadorUtf8.encode(palabra)) disfrazada += this.aCaracter[b];
        for (const id of this.bpe(disfrazada)) ids.push(id);
      }
    }
    return ids;
  }

  /** Lista de números -> bytes UTF-8 (un trozo puede ser medio carácter). */
  bytes(ids) {
    const salida = [];
    for (const id of ids) {
      const trozo = this.inverso[id];
      if (trozo === undefined || this.especiales.has(trozo)) continue;
      for (const c of trozo) salida.push(this.aByte.get(c));
    }
    return new Uint8Array(salida);
  }

  /** Lista de números -> texto. */
  decodificar(ids) {
    return new TextDecoder("utf-8").decode(this.bytes(ids));
  }

  /** Cómo se ve un solo trozo (para enseñarlo en pantalla). */
  trozo(id) {
    if (this.especiales.has(this.inverso[id])) return this.inverso[id];
    return this.decodificar([id]);
  }
}
