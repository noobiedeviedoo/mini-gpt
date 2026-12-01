// Cuentas y formatos de la demo que no dependen del navegador (así se pueden probar).

/** Media de las cabezas de una capa: atencion[capa][cabeza][j] -> [j]. */
export function mediaCabezas(atencion, capa) {
  const cabezas = atencion?.[capa];
  if (!cabezas || cabezas.length === 0) return [];
  const n = cabezas[0].length;
  const media = new Array(n).fill(0);
  for (const cabeza of cabezas) for (let j = 0; j < n; j++) media[j] += cabeza[j] / cabezas.length;
  return media;
}

/** Cada peso entre 0 y 1, tomando el mayor como 1 (para pintar la intensidad). */
export function relativoAlMaximo(pesos) {
  const maximo = Math.max(0, ...pesos);
  return pesos.map((p) => (maximo > 0 ? p / maximo : 0));
}

/** Los k pesos más altos: [{indice, peso}], de mayor a menor. */
export function mayores(pesos, k = 5) {
  return pesos
    .map((peso, indice) => ({ indice, peso }))
    .sort((a, b) => b.peso - a.peso || a.indice - b.indice)
    .slice(0, k);
}

/** 0,1234 -> "12,3 %". Lo muy pequeño se dice como "menos de 0,1 %". */
export function porcentaje(p) {
  const v = p * 100;
  if (v > 0 && v < 0.05) return "menos de 0,1 %";
  return `${v.toFixed(1).replace(".", ",")} %`;
}

/** Enseña un trozo con sus espacios y saltos visibles: " río" -> "␣río". */
export function mostrarTrozo(trozo) {
  if (trozo === "") return "(vacío)";
  return trozo.replace(/\n/g, "↵").replace(/ /g, "␣");
}

/** 3,1332 -> "3,13" */
export function decimales(x, n = 2) {
  return x.toFixed(n).replace(".", ",");
}

/** 60000 -> "60.000" (sin depender de la configuración regional del navegador). */
export function miles(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Prepara la curva del error para dibujarla en un SVG.
 * @param {{paso:number, loss_train:number, loss_val:number}[]} datos
 * @param {{ancho:number, alto:number, margen:{izq:number,der:number,arr:number,abj:number}, desdePaso?:number}} o
 * @returns {{train:string, val:string, x:(paso:number)=>number, y:(valor:number)=>number,
 *   yMin:number, yMax:number, pasoMin:number, pasoMax:number}}
 */
export function construirCurva(datos, { ancho, alto, margen, desdePaso = 0 }) {
  const vista = datos.filter((d) => d.paso >= desdePaso);
  if (vista.length === 0) throw new Error("No hay datos para dibujar");
  const pasoMin = vista[0].paso;
  const pasoMax = vista[vista.length - 1].paso;
  const valores = vista.flatMap((d) => [d.loss_train, d.loss_val]);
  const yMin = Math.floor(Math.min(...valores) * 10) / 10;
  const yMax = Math.ceil(Math.max(...valores) * 10) / 10;
  const util = { w: ancho - margen.izq - margen.der, h: alto - margen.arr - margen.abj };
  const x = (paso) => margen.izq + (pasoMax === pasoMin ? 0 : ((paso - pasoMin) / (pasoMax - pasoMin)) * util.w);
  const y = (valor) => margen.arr + (yMax === yMin ? util.h / 2 : (1 - (valor - yMin) / (yMax - yMin)) * util.h);
  const ruta = (clave) =>
    vista.map((d, i) => `${i === 0 ? "M" : "L"}${x(d.paso).toFixed(1)} ${y(d[clave]).toFixed(1)}`).join(" ");
  return { train: ruta("loss_train"), val: ruta("loss_val"), x, y, yMin, yMax, pasoMin, pasoMax };
}

/**
 * Separa los espacios del principio de un trozo: " río" -> {espacios: " ", resto: "río"}.
 * Así el espacio se escribe fuera del botón y una línea nunca empieza con un hueco visible.
 * Si el trozo son solo espacios, no se separa nada (el botón conserva algo que tocar).
 */
export function separarEspacioInicial(trozo) {
  const resto = trozo.replace(/^ +/, "");
  if (resto === "") return { espacios: "", resto: trozo };
  return { espacios: trozo.slice(0, trozo.length - resto.length), resto };
}
