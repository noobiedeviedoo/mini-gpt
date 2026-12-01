// Pruebas de las cuentas de la demo. Uso (desde la raíz):  node web/demo/pruebas/logica.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Tokenizador } from "../../motor/tokenizador.js";
import { MiniGPT } from "../../motor/transformador.js";
import { generar } from "../../motor/generar.js";
import { mediaCabezas, relativoAlMaximo, mayores, porcentaje, mostrarTrozo, miles, construirCurva, separarEspacioInicial } from "../logica.js";

let fallos = 0;
const prueba = (nombre, f) => {
  try {
    f();
    console.log(`✓ ${nombre}`);
  } catch (e) {
    console.log(`✗ ${nombre}\n  ${e.message}`);
    fallos++;
  }
};

prueba("la media de cabezas promedia solo la capa pedida", () => {
  const atencion = [
    [[1, 0, 0], [0, 1, 0]],
    [[0, 0, 1], [0, 0, 1]],
  ];
  assert.deepEqual(mediaCabezas(atencion, 0), [0.5, 0.5, 0]);
  assert.deepEqual(mediaCabezas(atencion, 1), [0, 0, 1]);
  assert.deepEqual(mediaCabezas(atencion, 7), []);
  assert.deepEqual(mediaCabezas(null, 0), []);
});

prueba("relativoAlMaximo deja el mayor en 1 y aguanta ceros", () => {
  assert.deepEqual(relativoAlMaximo([0.2, 0.4, 0.1]), [0.5, 1, 0.25]);
  assert.deepEqual(relativoAlMaximo([0, 0]), [0, 0]);
  assert.deepEqual(relativoAlMaximo([]), []);
});

prueba("mayores ordena de más a menos y respeta k", () => {
  assert.deepEqual(mayores([0.1, 0.5, 0.3, 0.5], 3), [
    { indice: 1, peso: 0.5 },
    { indice: 3, peso: 0.5 },
    { indice: 2, peso: 0.3 },
  ]);
});

prueba("porcentaje usa coma decimal y avisa de lo mínimo", () => {
  assert.equal(porcentaje(0.1234), "12,3 %");
  assert.equal(porcentaje(1), "100,0 %");
  assert.equal(porcentaje(0.00001), "menos de 0,1 %");
  assert.equal(porcentaje(0), "0,0 %");
});

prueba("mostrarTrozo hace visibles espacios y saltos de línea", () => {
  assert.equal(mostrarTrozo(" río"), "␣río");
  assert.equal(mostrarTrozo(".\n"), ".↵");
  assert.equal(mostrarTrozo(""), "(vacío)");
});

prueba("miles separa con puntos", () => {
  assert.equal(miles(60000), "60.000");
  assert.equal(miles(500), "500");
  assert.equal(miles(1234567), "1.234.567");
});

prueba("construirCurva escala bien los extremos y filtra por paso", () => {
  const datos = [
    { paso: 0, loss_train: 9, loss_val: 9 },
    { paso: 1000, loss_train: 4, loss_val: 5 },
    { paso: 2000, loss_train: 3, loss_val: 3.5 },
  ];
  const m = { izq: 10, der: 10, arr: 10, abj: 10 };
  const c = construirCurva(datos, { ancho: 110, alto: 110, margen: m });
  assert.equal(c.x(0), 10);
  assert.equal(c.x(2000), 100);
  assert.equal(c.y(c.yMax), 10);
  assert.equal(c.y(c.yMin), 100);
  assert.ok(c.train.startsWith("M10.0 10.0"));
  const zoom = construirCurva(datos, { ancho: 110, alto: 110, margen: m, desdePaso: 1000 });
  assert.equal(zoom.pasoMin, 1000);
  assert.equal(zoom.yMax, 5);
  assert.equal(zoom.yMin, 3);
  assert.throws(() => construirCurva(datos, { ancho: 110, alto: 110, margen: m, desdePaso: 5000 }));
});

prueba("la curva real del entrenamiento baja del paso 0 al 60.000", () => {
  const aqui = dirname(fileURLToPath(import.meta.url));
  const datos = JSON.parse(readFileSync(join(aqui, "..", "..", "modelo", "evolucion.json"), "utf-8"));
  assert.equal(datos[0].paso, 0);
  assert.equal(datos.at(-1).paso, 60000);
  const c = construirCurva(datos, { ancho: 300, alto: 200, margen: { izq: 40, der: 10, arr: 10, abj: 30 } });
  assert.ok(c.y(datos[0].loss_val) < c.y(datos.at(-1).loss_val), "el error del principio debe quedar más arriba");
  for (const t of Object.values(datos.at(-1).textos)) assert.ok(t.length > 20);
});

// Con el modelo de verdad: lo que la demo enseña tiene sentido y llega a tiempo.
{
  const aqui = dirname(fileURLToPath(import.meta.url));
  const carpeta = join(aqui, "..", "..", "modelo");
  const tok = new Tokenizador(JSON.parse(readFileSync(join(carpeta, "tokenizador.json"), "utf-8")));
  const pesos = readFileSync(join(carpeta, "pesos.bin"));
  const modelo = new MiniGPT(
    JSON.parse(readFileSync(join(carpeta, "modelo.json"), "utf-8")),
    pesos.buffer.slice(pesos.byteOffset, pesos.byteOffset + pesos.byteLength),
  );
  const inicio = Date.now();
  const pasos = [];
  for await (const p of generar(modelo, tok, "La ciudad de", { trozos: 40, semilla: 1 })) pasos.push(p);
  const segundos = (Date.now() - inicio) / 1000;

  prueba("40 trozos se escriben en menos de 5 segundos", () => {
    assert.equal(pasos.length, 40);
    assert.ok(segundos < 5, `tardó ${segundos} s`);
  });
  prueba("cada paso trae probabilidades que suman <= 1 y vienen ordenadas de mayor a menor", () => {
    for (const p of pasos) {
      const suma = p.candidatos.reduce((a, c) => a + c.prob, 0);
      assert.ok(suma > 0 && suma <= 1.0001);
      assert.ok(p.candidatos.every((c, i) => i === 0 || c.prob <= p.candidatos[i - 1].prob));
    }
  });
  prueba("la atención de cada capa sale de 6 cabezas y la media suma 1 sobre los trozos anteriores", () => {
    const p = pasos[10];
    for (let capa = 0; capa < 6; capa++) {
      const media = mediaCabezas(p.atencion, capa);
      assert.equal(media.length, p.ids.length - 1);
      assert.ok(Math.abs(media.reduce((a, b) => a + b, 0) - 1) < 1e-3);
    }
  });
}

prueba("separarEspacioInicial saca los espacios del principio y respeta el resto", () => {
  assert.deepEqual(separarEspacioInicial(" río"), { espacios: " ", resto: "río" });
  assert.deepEqual(separarEspacioInicial("  a b"), { espacios: "  ", resto: "a b" });
  assert.deepEqual(separarEspacioInicial("río "), { espacios: "", resto: "río " });
  assert.deepEqual(separarEspacioInicial(" "), { espacios: "", resto: " " });
  assert.deepEqual(separarEspacioInicial("\n"), { espacios: "", resto: "\n" });
});

if (fallos) {
  console.log(`\n${fallos} prueba(s) fallan`);
  process.exit(1);
}
console.log("\nTodas las pruebas pasan");
