// Comprueba que el motor de JavaScript da lo mismo que PyTorch.
// Uso (desde la raíz del repo):  node web/motor/pruebas/prueba.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Tokenizador } from "../tokenizador.js";
import { MiniGPT } from "../transformador.js";
import { generar } from "../generar.js";

const aqui = dirname(fileURLToPath(import.meta.url));
const carpetaModelo = join(aqui, "..", "..", "modelo");
const leerJson = (ruta) => JSON.parse(readFileSync(ruta, "utf-8"));
let fallos = 0;
const comprobar = (ok, mensaje) => {
  console.log(`${ok ? "✓" : "✗"} ${mensaje}`);
  if (!ok) fallos++;
};

const referencia = leerJson(join(aqui, "referencia.json"));
const tok = new Tokenizador(leerJson(join(carpetaModelo, "tokenizador.json")));

// 1. Tokenizador: mismos números, trozo a trozo.
let distintos = 0;
let totalTrozos = 0;
for (const { texto, ids } of referencia.tokenizacion) {
  const mios = tok.codificar(texto);
  totalTrozos += ids.length;
  if (mios.length !== ids.length || mios.some((v, i) => v !== ids[i])) {
    if (distintos < 3) console.log("  distinto:", JSON.stringify(texto.slice(0, 80)));
    distintos++;
  }
  if (tok.decodificar(ids) !== texto) {
    console.log("  al decodificar no sale el texto:", JSON.stringify(texto.slice(0, 80)));
    distintos++;
  }
}
comprobar(distintos === 0, `tokenizador: ${referencia.tokenizacion.length} textos (${totalTrozos.toLocaleString("es")} trozos), ${distintos} diferencias`);

// 2. Modelo: mismas puntuaciones que PyTorch.
const indice = leerJson(join(carpetaModelo, "modelo.json"));
const pesos = readFileSync(join(carpetaModelo, "pesos.bin"));
const modelo = new MiniGPT(indice, pesos.buffer.slice(pesos.byteOffset, pesos.byteOffset + pesos.byteLength));
for (const caso of referencia.modelo) {
  const sesion = modelo.nuevaSesion();
  let r;
  for (const id of caso.ids) r = modelo.paso(sesion, id, { conAtencion: true });
  let maxDif = 0;
  caso.puntuaciones_ultima.forEach((v, i) => (maxDif = Math.max(maxDif, Math.abs(v - r.puntuaciones[i]))));
  const ordenMio = Array.from(r.puntuaciones.keys()).sort((a, b) => r.puntuaciones[b] - r.puntuaciones[a]).slice(0, 10);
  const mismoTop = caso.top10.every(([id], i) => id === ordenMio[i]);
  const sumas = r.atencion.flat().map((fila) => fila.reduce((a, b) => a + b, 0));
  const atencionOk = sumas.every((s) => Math.abs(s - 1) < 1e-4);
  comprobar(
    maxDif < 1e-2 && mismoTop && atencionOk,
    `modelo «${caso.texto.slice(0, 40)}»: diferencia máx. ${maxDif.toExponential(1)}, top-10 ${mismoTop ? "igual" : "DISTINTO"}, atención ${atencionOk ? "suma 1" : "MAL"}`,
  );
}

// 3. Velocidad: lo que tarda en escribir 40 trozos (el criterio pide < 5 s).
const inicio = performance.now();
let ultimo;
for await (const paso of generar(modelo, tok, "La ciudad de", { trozos: 40, semilla: 1 })) ultimo = paso;
const segundos = (performance.now() - inicio) / 1000;
comprobar(segundos < 5, `40 trozos en ${segundos.toFixed(2)} s`);
console.log(`  «${ultimo.texto}»`);

process.exit(fallos ? 1 : 0);
