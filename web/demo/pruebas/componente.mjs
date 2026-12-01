// Comprobaciones del componente sin navegador:
//  1. el módulo carga y registra la etiqueta;
//  2. todo id que el código busca existe en la plantilla (si no, la demo se rompería en el navegador);
//  3. la página mínima solo contiene el componente y su script;
//  4. no hay llamadas a servicios externos.
// Uso (desde la raíz):  node web/demo/pruebas/componente.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const aqui = dirname(fileURLToPath(import.meta.url));
const web = join(aqui, "..", "..");
const fuente = readFileSync(join(web, "demo", "mini-gpt-demo.js"), "utf-8");
const pagina = readFileSync(join(web, "index.html"), "utf-8");
let fallos = 0;
const prueba = async (nombre, f) => {
  try {
    await f();
    console.log(`✓ ${nombre}`);
  } catch (e) {
    console.log(`✗ ${nombre}\n  ${e.message}`);
    fallos++;
  }
};

await prueba("el módulo se carga y registra <mini-gpt-demo>", async () => {
  const registrados = new Map();
  globalThis.HTMLElement = class {};
  globalThis.customElements = { get: (n) => registrados.get(n), define: (n, c) => registrados.set(n, c) };
  await import("../mini-gpt-demo.js");
  assert.ok(registrados.has("mini-gpt-demo"));
  assert.equal(typeof registrados.get("mini-gpt-demo").prototype.escribir, "function");
});

await prueba("todo id usado con $(\"…\") existe en la plantilla", () => {
  const plantilla = fuente.slice(fuente.indexOf("const PLANTILLA"), fuente.indexOf("class MiniGPTDemo"));
  const ids = new Set([...plantilla.matchAll(/\bid="([^"]+)"/g)].map((m) => m.at(1)));
  const usados = [...new Set([...fuente.matchAll(/\$\("([^"]+)"\)/g)].map((m) => m[1]))];
  // Los de progreso se crean al vuelo.
  const dinamicos = new Set(["texto-progreso", "titulo-grafico"]);
  const faltan = usados.filter((u) => !ids.has(u) && !dinamicos.has(u));
  assert.deepEqual(faltan, []);
  assert.ok(usados.length > 25, "se esperaban muchos ids usados");
});

await prueba("los ids de la plantilla no se repiten", () => {
  const plantilla = fuente.slice(fuente.indexOf("const PLANTILLA"), fuente.indexOf("class MiniGPTDemo"));
  const ids = [...plantilla.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
});

await prueba("la página mínima solo trae el componente y su script", () => {
  assert.match(pagina, /<mini-gpt-demo modelo="modelo"><\/mini-gpt-demo>/);
  assert.match(pagina, /<script type="module" src="demo\/mini-gpt-demo\.js"><\/script>/);
  assert.match(pagina, /<html lang="es">/);
  assert.match(pagina, /<meta name="description"/);
  assert.equal((pagina.match(/<script/g) ?? []).length, 1);
  assert.doesNotMatch(pagina, /<nav|<header|<form/);
});

await prueba("sin servicios externos, cookies ni analítica", () => {
  for (const [nombre, texto] of [["componente", fuente], ["página", pagina]]) {
    assert.doesNotMatch(texto, /https?:\/\/(?!www\.w3\.org)/, `${nombre} llama a una URL externa`);
    assert.doesNotMatch(texto, /document\.cookie|localStorage|sessionStorage|sendBeacon|gtag|googleapis/, nombre);
  }
});

await prueba("el modelo no se descarga al cargar: solo se pide desde cargarModelo()", () => {
  const llamadas = [...fuente.matchAll(/MiniGPT\.cargar\(|Tokenizador\.cargar\(/g)].length;
  assert.equal(llamadas, 2);
  const cuerpoConectado = fuente.slice(fuente.indexOf("connectedCallback()"), fuente.indexOf("disconnectedCallback()"));
  assert.doesNotMatch(cuerpoConectado, /cargarModelo|MiniGPT\.cargar/);
});

if (fallos) {
  console.log(`\n${fallos} prueba(s) fallan`);
  process.exit(1);
}
console.log("\nTodas las pruebas pasan");
