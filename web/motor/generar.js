// Elegir el siguiente trozo y escribir texto, igual que MiniGPT.generar en
// scripts/modelo.py: penalización por repetir -> temperatura -> top-p -> sorteo.

/** Generador de números al azar con semilla (mulberry32): mismo sorteo cada vez. */
export function azarConSemilla(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Convierte las puntuaciones en probabilidades y sortea el siguiente trozo.
 * @returns {{id: number, candidatos: {id: number, prob: number, enNucleo: boolean}[]}}
 *   candidatos: los 10 más probables tras penalización y temperatura; enNucleo
 *   indica si entraban en el sorteo de top-p.
 */
export function elegir(puntuaciones, { temperatura = 0.7, topP = 0.9, penalizacion = 1.2, previos = [], azar = Math.random } = {}) {
  const p = Float32Array.from(puntuaciones);
  if (penalizacion !== 1) {
    for (const id of new Set(previos)) p[id] = p[id] > 0 ? p[id] / penalizacion : p[id] * penalizacion;
  }
  let maximo = -Infinity;
  for (let i = 0; i < p.length; i++) if (p[i] / temperatura > maximo) maximo = p[i] / temperatura;
  const prob = new Float64Array(p.length);
  let total = 0;
  for (let i = 0; i < p.length; i++) {
    prob[i] = Math.exp(p[i] / temperatura - maximo);
    total += prob[i];
  }
  for (let i = 0; i < p.length; i++) prob[i] /= total;

  const orden = Array.from(prob.keys()).sort((a, b) => prob[b] - prob[a]);
  // Top-p: se quedan los primeros hasta sumar topP (el primero siempre).
  let acumulada = 0;
  let nucleo = 0;
  while (nucleo < orden.length && acumulada <= topP) {
    acumulada += prob[orden[nucleo]];
    nucleo++;
  }
  let r = azar() * acumulada;
  let id = orden[nucleo - 1];
  for (let k = 0; k < nucleo; k++) {
    r -= prob[orden[k]];
    if (r <= 0) {
      id = orden[k];
      break;
    }
  }
  const candidatos = orden.slice(0, 10).map((i, k) => ({ id: i, prob: prob[i], enNucleo: k < nucleo }));
  return { id, candidatos };
}

/**
 * Continúa un texto, trozo a trozo.
 * Cada vuelta devuelve {id, texto, ids, candidatos, atencion}:
 *   texto/ids: todo lo escrito hasta ahora, comienzo incluido.
 *   candidatos: los trozos que se planteaba el modelo antes de elegir este.
 *   atencion[capa][cabeza][j]: cuánto miraba el modelo a cada trozo anterior
 *     (ids[j], sin contar el recién elegido) en el momento de elegirlo.
 * Si se pasa una señal (AbortSignal), se puede parar a mitad.
 */
export async function* generar(modelo, tokenizador, comienzo, opciones = {}) {
  const { trozos = 40, conAtencion = true, semilla, senal, ...sorteo } = opciones;
  const azar = semilla === undefined ? Math.random : azarConSemilla(semilla);
  const limite = modelo.config.contexto;
  let ids = tokenizador.codificar(comienzo);
  if (ids.length === 0) ids = [tokenizador.idFin];
  ids = ids.slice(-(limite - trozos)); // que quepan comienzo y continuación
  const sesion = modelo.nuevaSesion();
  let ultimo;
  ids.forEach((id, i) => {
    ultimo = modelo.paso(sesion, id, { conAtencion: conAtencion && i === ids.length - 1 });
  });
  for (let n = 0; n < trozos; n++) {
    if (senal?.aborted) return;
    const { id, candidatos } = elegir(ultimo.puntuaciones, { ...sorteo, previos: ids, azar });
    if (id === tokenizador.idFin) return;
    const atencion = ultimo.atencion;
    ids.push(id);
    yield { id, texto: tokenizador.decodificar(ids), ids: [...ids], candidatos, atencion };
    if (n === trozos - 1 || sesion.posicion >= limite) return;
    ultimo = modelo.paso(sesion, id, { conAtencion });
    await new Promise((resolver) => setTimeout(resolver, 0)); // deja respirar a la página
  }
}
