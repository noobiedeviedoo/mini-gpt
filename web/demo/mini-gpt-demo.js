// <mini-gpt-demo modelo="../modelo">: la demo de mini-gpt como etiqueta.
// Se ejecuta entera en el navegador. No llama a ningún servidor ni pide datos.
// El modelo (28 MB) solo se descarga la primera vez que alguien pulsa «Escribir».
//
// Se puede retocar desde fuera con variables CSS (todas empiezan por --mgd-):
//   --mgd-fondo, --mgd-superficie, --mgd-borde, --mgd-texto, --mgd-texto-suave,
//   --mgd-acento, --mgd-acento-texto, --mgd-acento-2 (segunda línea de la curva), --mgd-error,
//   --mgd-fuente-titulo, --mgd-fuente-texto, --mgd-fuente-codigo
import { Tokenizador } from "../motor/tokenizador.js";
import { MiniGPT } from "../motor/transformador.js";
import { generar } from "../motor/generar.js";
import {
  mediaCabezas, relativoAlMaximo, mayores, porcentaje, mostrarTrozo, decimales, miles, construirCurva, separarEspacioInicial,
} from "./logica.js";

const COMIENZOS = ["La ciudad de", "El río", "En el año 1950,", "La especie", "El partido político"];
const MARGEN_CURVA = { izq: 48, der: 14, arr: 14, abj: 36 };
const MAL_MODELO_URL = "No se pudo descargar el modelo. Comprueba la conexión y pulsa «Escribir» para reintentarlo.";

const ESTILOS = `
:host {
  display: block;
  box-sizing: border-box;
  max-width: 100%;
  background: var(--mgd-fondo, #0d0f14);
  color: var(--mgd-texto, #e7e9ef);
  font: 16px/1.6 var(--mgd-fuente-texto, Inter, system-ui, sans-serif);
  --acento: var(--mgd-acento, #7fa6ee);
  --superficie: var(--mgd-superficie, #151922);
  --borde: var(--mgd-borde, #2b3242);
  --suave: var(--mgd-texto-suave, #a3abbd);
  --sobre-acento: var(--mgd-acento-texto, #0d1424);
  --campo: color-mix(in srgb, var(--mgd-fondo, #0d0f14) 65%, black);
  --acento2: var(--mgd-acento-2, #e8b86d);
  --error: var(--mgd-error, #ff9b9b);
  --codigo: var(--mgd-fuente-codigo, "JetBrains Mono", ui-monospace, monospace);
  --titulo: var(--mgd-fuente-titulo, "Space Grotesk", Inter, system-ui, sans-serif);
}
*, *::before, *::after { box-sizing: border-box; }
.demo { padding: 16px; min-width: 0; }
h2, h3, h4, p { margin: 0; }
h2 { font: 600 1.5rem/1.2 var(--titulo); }
h3 { font: 600 1.25rem/1.3 var(--titulo); }
h4 { font: 600 1.0625rem/1.3 var(--titulo); margin-bottom: 4px; }
p, li, label, summary, output { max-width: 68ch; }
.suave { color: var(--suave); }
.intro { margin: 8px 0 12px; }
.nota { border-left: 3px solid var(--acento); padding: 4px 0 4px 12px; margin-bottom: 16px; }
:focus-visible { outline: 3px solid var(--acento); outline-offset: 2px; }
button, input, select { font: inherit; color: inherit; }
button {
  min-height: 44px; min-width: 44px; padding: 8px 16px; cursor: pointer;
  background: var(--superficie); border: 1px solid var(--borde); border-radius: 8px;
}
button:hover:not(:disabled) { border-color: var(--acento); }
button:disabled { opacity: 0.55; cursor: not-allowed; }
button.principal { background: var(--acento); color: var(--sobre-acento); border-color: var(--acento); font-weight: 600; }
button[aria-pressed="true"], button[aria-selected="true"] { border-color: var(--acento); box-shadow: inset 0 -3px 0 var(--acento); }
.pestanas { display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap; }
.fila { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }

/* Cada bloque de la demo: número (si es un paso), título y una frase de para qué sirve. */
.bloque { border: 1px solid var(--borde); border-radius: 12px; padding: 16px; margin-bottom: 16px; min-width: 0; }
.bloque > header { display: flex; gap: 12px; align-items: baseline; margin-bottom: 4px; }
.bloque > header h3 { overflow-wrap: anywhere; }
.numero {
  flex: none; align-self: center; width: 28px; height: 28px; border-radius: 50%;
  display: grid; place-items: center; background: var(--acento); color: var(--sobre-acento);
  font: 600 1rem/1 var(--titulo);
}
.bloque > .para { color: var(--suave); margin-bottom: 12px; }

/* El campo donde se escribe: borde marcado e icono de lápiz, para que no parezca un botón. */
.editor { position: relative; margin: 4px 0 8px; }
.editor svg { position: absolute; left: 12px; top: 14px; width: 20px; height: 20px; fill: none; stroke: var(--acento); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
input[type="text"] {
  width: 100%; min-height: 48px; padding: 8px 12px 8px 42px; background: var(--campo);
  border: 2px solid var(--acento); border-radius: 8px; font-size: 1.125rem; caret-color: var(--acento);
}
input[type="text"]::placeholder { color: var(--suave); opacity: 1; }
input[type="range"] { width: 100%; min-height: 44px; accent-color: var(--acento); }
.ejemplos { margin: 4px 0 16px; gap: 4px 8px; }
.ejemplos .suave { margin-right: 4px; }
.ejemplos button {
  min-height: 44px; padding: 4px 14px; background: transparent; border: 1px dashed var(--suave);
  border-radius: 999px; font-size: 1rem; 
}
.ejemplos button:hover { border-style: solid; }
.controles { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); margin: 12px 0; }
details { margin: 12px 0; }
summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; gap: 8px; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary::before {
  content: ""; width: 8px; height: 8px; border-right: 2px solid var(--acento); border-bottom: 2px solid var(--acento);
  transform: rotate(-45deg); transition: transform 0.15s; margin: 0 4px;
}
details[open] > summary::before { transform: rotate(45deg); }
.estado { min-height: 1.6em; margin: 8px 0; }
.estado:empty { min-height: 0; margin: 0; }
.error { color: var(--error); }
progress { width: 100%; height: 12px; accent-color: var(--acento); }
.salida {
  background: var(--superficie); border: 1px solid var(--borde); border-radius: 8px;
  padding: 12px; min-height: 120px; white-space: pre-wrap; overflow-wrap: anywhere;
  font-family: var(--codigo); line-height: 1.9; max-width: 80ch;
}
.salida .vacio { color: var(--suave); font-family: var(--mgd-fuente-texto, Inter, system-ui, sans-serif); }
.salida button.trozo {
  display: inline; min-height: 0; min-width: 0; padding: 2px 0; margin: 0; font: inherit;
  background: none; border: 0; border-bottom: 1px dotted var(--suave); border-radius: 0; white-space: pre-wrap;
}
.salida button.trozo:hover { background: color-mix(in srgb, var(--acento) 25%, transparent); }
.salida button.trozo[aria-pressed="true"] { background: var(--acento); color: var(--sobre-acento); box-shadow: none; }
#ayuda-trozos { margin-top: 8px; }
.mover { margin: 8px 0 16px; }
code, .mono { font-family: var(--codigo); }
.tarjetas { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); }
.tarjeta { background: var(--superficie); border: 1px solid var(--borde); border-radius: 8px; padding: 12px; min-width: 0; }
.tarjeta > p { margin-bottom: 8px; }
.candidatos { list-style: none; padding: 0; margin: 8px 0; display: grid; gap: 6px; }
.candidatos li { display: grid; grid-template-columns: minmax(5ch, 12ch) 1fr auto; gap: 8px; align-items: center; max-width: none; }
.candidatos code { overflow-wrap: anywhere; }
.candidatos .barra { background: var(--campo); border: 1px solid var(--borde); border-radius: 4px; height: 20px; }
.candidatos .barra span { display: block; height: 100%; background: var(--acento); border-radius: 3px; }
.candidatos .fuera .barra span { background: repeating-linear-gradient(45deg, var(--suave) 0 4px, transparent 4px 8px); }
.candidatos .elegido code { background: var(--acento); color: var(--sobre-acento); padding: 0 4px; border-radius: 4px; }
.candidatos .num { text-align: right; }
.capas { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 4px 0 8px; }
.mapa {
  font-family: var(--codigo); white-space: pre-wrap; overflow-wrap: anywhere; line-height: 2;
  background: var(--campo); border: 1px solid var(--borde); border-radius: 8px; padding: 12px; margin: 8px 0;
}
.mapa span { border-radius: 3px; background: color-mix(in srgb, var(--acento) calc(var(--i, 0) * 100%), transparent); }
.mapa span.fuerte { color: var(--sobre-acento); }
.grafico { width: 100%; height: auto; max-width: 640px; display: block; overflow: visible; }
.grafico text { fill: var(--suave); font: 16px var(--codigo); }
.grafico .rejilla { stroke: var(--borde); }
.grafico .eje { stroke: var(--suave); }
.grafico .linea-train { fill: none; stroke: var(--acento2); stroke-width: 2.5; stroke-dasharray: 7 4; }
.grafico .linea-val { fill: none; stroke: var(--acento); stroke-width: 4; }
.grafico .marca { stroke: var(--suave); stroke-dasharray: 2 3; }
.grafico circle.p-val { fill: var(--acento); }
.grafico circle.p-train { fill: var(--acento2); }
.leyenda { display: flex; gap: 16px; flex-wrap: wrap; margin: 4px 0 8px; }
.leyenda i { display: inline-block; width: 28px; height: 0; border-top: 4px solid; vertical-align: middle; margin-right: 6px; }
.leyenda .l-val i { border-color: var(--acento); }
.leyenda .l-train i { border-color: var(--acento2); border-top-style: dashed; border-top-width: 3px; }
.textos { display: grid; gap: 12px; margin-top: 12px; }
.textos article { background: var(--superficie); border: 1px solid var(--borde); border-radius: 8px; padding: 12px; }
.textos p { white-space: pre-wrap; overflow-wrap: anywhere; font-family: var(--codigo); max-width: 80ch; }
.textos h4 { color: var(--suave); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (prefers-reduced-motion: no-preference) { progress { transition: none; } }
`;

const PLANTILLA = `
<div class="demo">
  <h2>Mini-GPT, en tu navegador</h2>
  <p class="intro">Un modelo de lenguaje pequeño (unos 14 millones de parámetros) entrenado desde cero en español.
    Escribe el comienzo de un texto y él lo continúa.</p>
  <p class="nota"><strong>Se inventa los datos.</strong> Aprendió cómo suena el español, no qué es verdad:
    los nombres, fechas y lugares que escribe no son reales. Funciona entero en tu dispositivo,
    sin enviar nada a ningún sitio.</p>

  <div class="pestanas" role="tablist" aria-label="Partes de la demo">
    <button role="tab" id="t-escribir" aria-controls="p-escribir" aria-selected="true" data-pestana="escribir">Escribir</button>
    <button role="tab" id="t-evolucion" aria-controls="p-evolucion" aria-selected="false" tabindex="-1" data-pestana="evolucion">Evolución del entrenamiento</button>
  </div>

  <section id="p-escribir" role="tabpanel" aria-labelledby="t-escribir">
    <section class="bloque" aria-labelledby="titulo-1">
      <header><span class="numero" aria-hidden="true">1</span><h3 id="titulo-1">Escribe un comienzo</h3></header>
      <p class="para">El modelo continuará lo que pongas, trozo a trozo.</p>
      <div class="editor">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19z"/><path d="M14.5 6.5l3 3"/></svg>
        <input id="comienzo" type="text" maxlength="200" value="" placeholder="Escribe aquí lo que quieras…" autocomplete="off" spellcheck="false" aria-labelledby="titulo-1">
      </div>
      <div class="ejemplos fila" role="group" aria-label="Comienzos de ejemplo">
        <span class="suave" aria-hidden="true">o prueba un ejemplo:</span>
      </div>

      <div class="controles">
        <div>
          <label for="temperatura">Temperatura: <output id="valor-temperatura">0,7</output></label>
          <input id="temperatura" type="range" min="0.1" max="1.5" step="0.1" value="0.7" aria-describedby="ayuda-temperatura">
          <p class="suave" id="ayuda-temperatura">Baja: más prudente y repetitivo. Alta: más arriesgado.</p>
        </div>
      </div>
      <details>
        <summary>Ajustes avanzados</summary>
        <div class="controles">
          <div>
            <label for="topp">Top-p: <output id="valor-topp">0,9</output></label>
            <input id="topp" type="range" min="0.5" max="1" step="0.05" value="0.9" aria-describedby="ayuda-topp">
            <p class="suave" id="ayuda-topp">Solo sortea entre los trozos que suman esta probabilidad. 1 los admite todos.</p>
          </div>
          <div>
            <label for="penalizacion">Penalización por repetir: <output id="valor-penalizacion">1,2</output></label>
            <input id="penalizacion" type="range" min="1" max="2" step="0.1" value="1.2" aria-describedby="ayuda-penalizacion">
            <p class="suave" id="ayuda-penalizacion">Más alta, menos repite lo ya escrito. 1 la quita.</p>
          </div>
          <div>
            <label for="trozos">Trozos a escribir: <output id="valor-trozos">40</output></label>
            <input id="trozos" type="range" min="10" max="120" step="10" value="40">
            <p class="suave">Un trozo es una palabra o parte de una palabra.</p>
          </div>
        </div>
      </details>

      <div class="fila">
        <button class="principal" id="escribir">Escribir</button>
        <button id="parar" disabled>Parar</button>
      </div>
      <p class="suave" id="aviso-descarga">La primera vez se descarga el modelo (28 MB). Después queda guardado en el navegador.</p>
      <div class="estado" id="estado" role="status" aria-live="polite"></div>
    </section>

    <section class="bloque" aria-labelledby="titulo-2">
      <header><span class="numero" aria-hidden="true">2</span><h3 id="titulo-2">Lo que ha escrito el modelo</h3></header>
      <p class="para">Aquí va saliendo el texto que continúa tu comienzo.</p>
      <div class="salida" id="salida" aria-label="Texto escrito" aria-busy="false"><span class="vacio">Aquí aparecerá el texto.</span></div>
      <p class="suave" id="ayuda-trozos" hidden>Toca cualquier trozo para ver qué pasó por dentro.</p>
    </section>

    <section class="bloque" aria-labelledby="titulo-detalle">
      <header><span class="numero" aria-hidden="true">3</span><h3 id="titulo-detalle">Por dentro del modelo</h3></header>
      <p class="para">Qué opciones tenía el modelo en el trozo que elijas, y a qué miraba para decidir.</p>
      <p id="detalle-vacio">Cuando haya texto, toca un trozo y verás aquí cómo lo eligió el modelo.</p>
      <div id="detalle" hidden>
        <div class="fila mover">
          <button id="anterior" aria-label="Trozo anterior">Anterior</button>
          <button id="siguiente" aria-label="Trozo siguiente">Siguiente</button>
          <span class="suave" id="posicion"></span>
        </div>
        <div class="tarjetas">
          <article class="tarjeta" aria-labelledby="titulo-prob">
            <h4 id="titulo-prob">¿Qué opciones tenía?</h4>
            <p class="suave">Antes de elegir, el modelo da una probabilidad a cada trozo posible. Estos eran los más probables.</p>
            <div id="vista-prob"></div>
          </article>
          <article class="tarjeta" aria-labelledby="titulo-atencion">
            <h4 id="titulo-atencion">¿En qué se fijaba?</h4>
            <p class="suave">Cuánto miraba el modelo a cada trozo anterior al elegir este. Más color, más atención. Casi siempre mira mucho al primer trozo; es normal.</p>
            <p class="suave">El modelo tiene 6 capas, una encima de otra; las primeras se fijan en cosas sencillas (qué palabra va junto a cuál) y las últimas en el sentido de la frase.</p>
            <div class="capas" id="capas" role="group" aria-label="Capa del modelo"><span class="suave" aria-hidden="true">Capa:</span></div>
            <div class="mapa" id="mapa"></div>
            <p id="resumen-atencion"></p>
          </article>
        </div>
      </div>
    </section>
  </section>

  <section id="p-evolucion" role="tabpanel" aria-labelledby="t-evolucion" hidden>
    <div class="estado" id="estado-evolucion" role="status" aria-live="polite"></div>
    <div id="contenido-evolucion" hidden>
      <section class="bloque" aria-labelledby="titulo-curva">
        <header><h3 id="titulo-curva">Cómo fue bajando el error</h3></header>
        <p class="para">El error mide cuánto se equivoca el modelo al adivinar el siguiente trozo: cuanto más bajo, mejor. Va del paso 0 (sin entrenar) al 60.000.</p>
        <div class="pestanas" role="group" aria-label="Escala de la curva">
          <button id="curva-todo" aria-pressed="true">Todo el entrenamiento</button>
          <button id="curva-zoom" aria-pressed="false">Ampliar desde el paso 5.000</button>
        </div>
        <div class="leyenda">
          <span class="l-val"><i></i>Error en validación</span>
          <span class="l-train"><i></i>Error en entrenamiento</span>
        </div>
        <svg class="grafico" id="grafico" role="img" aria-labelledby="titulo-grafico"></svg>
      </section>
      <section class="bloque" aria-labelledby="titulo-textos">
        <header><h3 id="titulo-textos">Cómo escribía en cada momento</h3></header>
        <p class="para">Mueve el paso del entrenamiento y mira cómo cambian los textos.</p>
        <label for="paso">Paso del entrenamiento: <output id="valor-paso">0</output></label>
        <input id="paso" type="range" min="0" max="60" step="1" value="0">
        <div class="fila mover">
          <button id="paso-menos" aria-label="Paso anterior">Anterior</button>
          <button id="paso-mas" aria-label="Paso siguiente">Siguiente</button>
        </div>
        <p id="cifras"></p>
        <div class="textos" id="textos"></div>
      </section>
    </div>
  </section>
</div>
`;

class MiniGPTDemo extends HTMLElement {
  constructor() {
    super();
    this.raiz = this.attachShadow({ mode: "open" });
    this.modelo = null;
    this.tok = null;
    this.descarga = null;
    this.pasos = [];
    this.comienzoVisible = "";
    this.seleccion = -1;
    this.capa = 5; // índice de la capa que se enseña (0 a 5): empieza en la última
    this.controlador = null;
    this.evolucion = null;
    this.zoom = false;
  }

  connectedCallback() {
    if (this.raiz.childElementCount) {
      this.observador?.observe(this);
      return;
    }
    const estilo = document.createElement("style");
    estilo.textContent = ESTILOS;
    const caja = document.createElement("div");
    caja.innerHTML = PLANTILLA;
    this.raiz.append(estilo, ...caja.childNodes);
    this.$ = (id) => this.raiz.getElementById(id);
    this.preparar();
    this.anchoVisto = 0;
    this.observador = new ResizeObserver(() => {
      if (this.evolucion && this.clientWidth !== this.anchoVisto) {
        this.anchoVisto = this.clientWidth;
        this.pintarEvolucion();
      }
    });
    this.observador.observe(this);
  }

  disconnectedCallback() {
    this.controlador?.abort();
    this.observador?.disconnect();
  }

  /** Dónde está la carpeta con el modelo: atributo «modelo», o ../modelo junto a este script. */
  get urlModelo() {
    const atributo = this.getAttribute("modelo");
    const base = atributo ? new URL(atributo, document.baseURI) : new URL("../modelo", import.meta.url);
    return base.href.replace(/\/$/, "");
  }

  preparar() {
    const $ = this.$;
    for (const texto of COMIENZOS) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = texto;
      b.addEventListener("click", () => {
        $("comienzo").value = texto;
        $("comienzo").focus();
      });
      this.raiz.querySelector(".ejemplos").append(b);
    }
    for (let n = 1; n <= 6; n++) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = String(n);
      b.dataset.capa = String(n - 1);
      b.setAttribute("aria-label", `Capa ${n} de 6`);
      b.setAttribute("aria-pressed", String(n - 1 === this.capa));
      b.addEventListener("click", () => this.cambiarCapa(n - 1));
      $("capas").append(b);
    }
    const pestanas = [...this.raiz.querySelectorAll("[data-pestana]")];
    pestanas.forEach((b, i) => {
      b.addEventListener("click", () => this.cambiarPestana(b.dataset.pestana));
      b.addEventListener("keydown", (e) => {
        const salto = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!salto) return;
        const otra = pestanas[(i + salto + pestanas.length) % pestanas.length];
        otra.focus();
        this.cambiarPestana(otra.dataset.pestana);
        e.preventDefault();
      });
    });

    const mostrar = (id, salida, formato) => {
      const f = () => ($(salida).textContent = formato($(id).value));
      $(id).addEventListener("input", f);
      f();
    };
    const coma = (v) => String(v).replace(".", ",");
    mostrar("temperatura", "valor-temperatura", coma);
    mostrar("topp", "valor-topp", coma);
    mostrar("penalizacion", "valor-penalizacion", coma);
    mostrar("trozos", "valor-trozos", coma);

    $("escribir").addEventListener("click", () => this.escribir());
    $("parar").addEventListener("click", () => this.controlador?.abort());
    $("comienzo").addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.escribir();
    });
    $("anterior").addEventListener("click", () => this.seleccionar(this.seleccion - 1, true));
    $("siguiente").addEventListener("click", () => this.seleccionar(this.seleccion + 1, true));
    $("curva-todo").addEventListener("click", () => this.cambiarZoom(false));
    $("curva-zoom").addEventListener("click", () => this.cambiarZoom(true));
    $("paso").addEventListener("input", () => this.pintarEvolucion());
    $("paso-menos").addEventListener("click", () => this.moverPaso(-1));
    $("paso-mas").addEventListener("click", () => this.moverPaso(1));
  }

  cambiarPestana(nombre) {
    for (const b of this.raiz.querySelectorAll("[data-pestana]")) {
      const activa = b.dataset.pestana === nombre;
      b.setAttribute("aria-selected", String(activa));
      b.tabIndex = activa ? 0 : -1;
      this.$(`p-${b.dataset.pestana}`).hidden = !activa;
    }
    if (nombre === "evolucion") this.cargarEvolucion();
  }

  // ---------- Escribir ----------

  /** Descarga el motor y el modelo la primera vez; las siguientes devuelve lo ya cargado. */
  cargarModelo() {
    if (this.descarga) return this.descarga;
    const $ = this.$;
    const base = this.urlModelo;
    this.descarga = (async () => {
      $("aviso-descarga").hidden = true;
      this.decir("Descargando el modelo…", true);
      this.tok = await Tokenizador.cargar(`${base}/tokenizador.json`);
      this.modelo = await MiniGPT.cargar(base, (recibido, total) => {
        const p = this.raiz.querySelector("progress");
        if (!p) return;
        if (total) {
          p.max = total;
          p.value = recibido;
        }
        $("texto-progreso").textContent = total
          ? `Descargando el modelo: ${Math.round((recibido / total) * 100)} % (${decimales(recibido / 1e6, 1)} de ${decimales(total / 1e6, 1)} MB)`
          : `Descargando el modelo: ${decimales(recibido / 1e6, 1)} MB`;
      });
      this.decir("");
    })().catch((e) => {
      this.descarga = null; // permite reintentar
      throw e;
    });
    return this.descarga;
  }

  /** Mensaje de estado; con progreso = true enseña una barra. */
  decir(texto, progreso = false, esError = false) {
    const caja = this.$("estado");
    caja.className = esError ? "estado error" : "estado";
    caja.replaceChildren();
    if (progreso) {
      const p = document.createElement("progress");
      p.setAttribute("aria-label", "Progreso de la descarga");
      const t = document.createElement("div");
      t.id = "texto-progreso";
      t.textContent = texto;
      caja.append(t, p);
    } else {
      caja.textContent = texto;
    }
  }

  async escribir() {
    const $ = this.$;
    if (this.controlador) return; // ya está escribiendo
    const comienzo = $("comienzo").value;
    if (comienzo.trim() === "") {
      this.decir("Escribe un comienzo o elige un ejemplo.", false, true);
      $("comienzo").focus();
      return;
    }
    const controlador = new AbortController();
    this.controlador = controlador;
    $("escribir").disabled = true;
    $("parar").disabled = false;
    $("salida").setAttribute("aria-busy", "true");
    try {
      await this.cargarModelo();
    } catch {
      this.decir(MAL_MODELO_URL, false, true);
      return this.terminar(controlador);
    }
    this.pasos = [];
    this.seleccion = -1;
    this.comienzoVisible = comienzo;
    $("detalle").hidden = true;
    $("detalle-vacio").hidden = false;
    $("titulo-detalle").textContent = "Por dentro del modelo";
    $("ayuda-trozos").hidden = true;
    this.pintarSalida(true);
    this.decir("Escribiendo…");
    try {
      const opciones = {
        trozos: Number($("trozos").value),
        temperatura: Number($("temperatura").value),
        topP: Number($("topp").value),
        penalizacion: Number($("penalizacion").value),
        conAtencion: true,
        senal: controlador.signal,
      };
      for await (const paso of generar(this.modelo, this.tok, comienzo, opciones)) {
        this.pasos.push(paso);
        this.anadirTrozo(this.pasos.length - 1);
        if (this.pasos.length === 1) $("ayuda-trozos").hidden = false;
        if (this.seleccion === -1) this.seleccionar(0, false);
        else this.$("siguiente").disabled = this.seleccion >= this.pasos.length - 1;
        this.$("posicion").textContent = `Trozo ${this.seleccion + 1} de ${this.pasos.length}`;
      }
      this.decir(controlador.signal.aborted ? "Parado." : "Listo.");
    } catch (e) {
      this.decir(`Algo falló al escribir: ${e.message}`, false, true);
    }
    this.terminar(controlador);
  }

  terminar(controlador) {
    if (this.controlador === controlador) this.controlador = null;
    this.$("escribir").disabled = false;
    this.$("parar").disabled = true;
    this.$("salida").setAttribute("aria-busy", "false");
  }

  /** Dibuja el comienzo; los trozos nuevos se van añadiendo después. */
  pintarSalida(vaciar) {
    const salida = this.$("salida");
    if (!vaciar) return;
    salida.replaceChildren();
    const comienzo = document.createElement("span");
    comienzo.textContent = this.comienzoVisible;
    salida.append(comienzo);
  }

  anadirTrozo(i) {
    const trozo = this.tok.trozo(this.pasos[i].id);
    const { espacios, resto } = separarEspacioInicial(trozo);
    if (espacios) this.$("salida").append(espacios); // el espacio queda fuera del botón
    const b = document.createElement("button");
    b.type = "button";
    b.className = "trozo";
    b.dataset.i = String(i);
    b.textContent = resto;
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", `Trozo ${i + 1}: ${mostrarTrozo(this.tok.trozo(this.pasos[i].id))}`);
    b.addEventListener("click", () => this.seleccionar(i, false));
    this.$("salida").append(b);
  }

  seleccionar(i, enfocar) {
    if (i < 0 || i >= this.pasos.length) return;
    this.seleccion = i;
    for (const b of this.$("salida").querySelectorAll("button.trozo")) {
      b.setAttribute("aria-pressed", String(Number(b.dataset.i) === i));
    }
    if (enfocar) this.$("salida").querySelector(`button[data-i="${i}"]`)?.scrollIntoView({ block: "nearest" });
    this.$("detalle").hidden = false;
    this.$("detalle-vacio").hidden = true;
    this.$("anterior").disabled = i === 0;
    this.$("siguiente").disabled = i >= this.pasos.length - 1 && !this.controlador;
    this.$("posicion").textContent = `Trozo ${i + 1} de ${this.pasos.length}`;
    this.pintarProbabilidades();
    this.pintarAtencion();
  }

  cambiarCapa(capa) {
    this.capa = capa;
    for (const b of this.$("capas").querySelectorAll("button")) {
      b.setAttribute("aria-pressed", String(Number(b.dataset.capa) === capa));
    }
    this.pintarAtencion();
  }

  pintarProbabilidades() {
    const paso = this.pasos[this.seleccion];
    const caja = this.$("vista-prob");
    caja.replaceChildren();
    const titulo = this.$("titulo-detalle");
    titulo.replaceChildren("Por dentro: cómo eligió «");
    const elegido = document.createElement("code");
    elegido.textContent = mostrarTrozo(this.tok.trozo(paso.id));
    titulo.append(elegido, "»");
    const lista = document.createElement("ul");
    lista.className = "candidatos";
    const maximo = Math.max(...paso.candidatos.map((c) => c.prob));
    for (const c of paso.candidatos) {
      const li = document.createElement("li");
      if (!c.enNucleo) li.className = "fuera";
      const nombre = document.createElement("code");
      nombre.textContent = mostrarTrozo(this.tok.trozo(c.id));
      if (c.id === paso.id) li.classList.add("elegido");
      const barra = document.createElement("div");
      barra.className = "barra";
      const relleno = document.createElement("span");
      relleno.style.width = `${(c.prob / maximo) * 100}%`;
      barra.append(relleno);
      const num = document.createElement("span");
      num.className = "num mono";
      num.textContent = porcentaje(c.prob);
      li.append(nombre, barra, num);
      if (c.id === paso.id) {
        const marca = document.createElement("span");
        marca.className = "sr";
        marca.textContent = "(el elegido)";
        li.append(marca);
      }
      lista.append(li);
    }
    const nota = document.createElement("p");
    nota.className = "suave";
    nota.textContent = "Las barras rayadas quedaron fuera del sorteo por el top-p. Las probabilidades ya tienen aplicadas la temperatura y la penalización.";
    caja.append(lista, nota);
  }

  pintarAtencion() {
    const paso = this.pasos[this.seleccion];
    if (!paso) return;
    const capa = this.capa;
    const media = mediaCabezas(paso.atencion, capa);
    const rel = relativoAlMaximo(media);
    const previos = paso.ids.slice(0, media.length);
    const mapa = this.$("mapa");
    mapa.replaceChildren();
    previos.forEach((id, j) => {
      const s = document.createElement("span");
      s.style.setProperty("--i", rel[j].toFixed(3));
      s.title = porcentaje(media[j]);
      if (rel[j] > 0.55) s.className = "fuerte";
      s.textContent = this.tok.trozo(id);
      mapa.append(s);
    });
    const arriba = mayores(media, 3)
      .map((m) => `«${mostrarTrozo(this.tok.trozo(previos[m.indice]))}» (${porcentaje(m.peso)})`)
      .join(", ");
    this.$("resumen-atencion").textContent =
      `Al elegir «${mostrarTrozo(this.tok.trozo(paso.id))}», en la capa ${capa + 1} miraba sobre todo a: ${arriba}.`;
  }

  // ---------- Evolución ----------

  async cargarEvolucion() {
    if (this.evolucion || this.cargandoEvolucion) return;
    this.cargandoEvolucion = true;
    const estado = this.$("estado-evolucion");
    estado.className = "estado";
    estado.textContent = "Cargando la evolución…";
    try {
      const r = await fetch(`${this.urlModelo}/evolucion.json`);
      if (!r.ok) throw new Error(String(r.status));
      this.evolucion = await r.json();
      estado.textContent = "";
      this.$("paso").max = String(this.evolucion.length - 1);
      this.$("paso").value = String(this.evolucion.length - 1);
      this.$("contenido-evolucion").hidden = false;
      this.pintarEvolucion();
    } catch {
      estado.className = "estado error";
      estado.textContent = "No se pudo cargar la evolución. Recarga la página para reintentarlo.";
    }
    this.cargandoEvolucion = false;
  }

  cambiarZoom(zoom) {
    this.zoom = zoom;
    this.$("curva-todo").setAttribute("aria-pressed", String(!zoom));
    this.$("curva-zoom").setAttribute("aria-pressed", String(zoom));
    this.pintarEvolucion();
  }

  moverPaso(delta) {
    const c = this.$("paso");
    c.value = String(Math.min(Number(c.max), Math.max(0, Number(c.value) + delta)));
    this.pintarEvolucion();
  }

  pintarEvolucion() {
    const datos = this.evolucion;
    if (!datos) return;
    const punto = datos[Number(this.$("paso").value)];
    this.$("valor-paso").textContent = miles(punto.paso);
    const desde = this.zoom ? 5000 : 0;
    const ancho = Math.min(640, Math.max(300, this.clientWidth - 32));
    const alto = Math.max(240, Math.round(ancho * 0.55));
    const c = construirCurva(datos, { ancho, alto, margen: MARGEN_CURVA, desdePaso: desde });
    const ns = "http://www.w3.org/2000/svg";
    const el = (nombre, atributos, texto) => {
      const e = document.createElementNS(ns, nombre);
      for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
      if (texto !== undefined) e.textContent = texto;
      return e;
    };
    const g = this.$("grafico");
    g.setAttribute("viewBox", `0 0 ${ancho} ${alto}`);
    g.replaceChildren(el("title", { id: "titulo-grafico" },
      `Curva del error de entrenamiento y validación, de ${miles(c.pasoMin)} a ${miles(c.pasoMax)} pasos`));
    const { izq, der, arr, abj } = MARGEN_CURVA;
    const rango = c.yMax - c.yMin;
    const salto = rango > 3 ? 1 : rango > 1 ? 0.5 : rango > 0.5 ? 0.2 : 0.1;
    for (let k = Math.ceil(c.yMin / salto - 1e-9); k * salto <= c.yMax + 1e-9; k++) {
      const v = k * salto;
      g.append(el("line", { class: "rejilla", x1: izq, x2: ancho - der, y1: c.y(v), y2: c.y(v) }));
      g.append(el("text", { x: izq - 6, y: c.y(v) + 5, "text-anchor": "end" }, decimales(v, salto < 1 ? 1 : 0)));
    }
    g.append(el("line", { class: "eje", x1: izq, x2: ancho - der, y1: alto - abj, y2: alto - abj }));
    g.append(el("text", { x: izq, y: alto - 10 }, miles(c.pasoMin)));
    g.append(el("text", { x: ancho - der, y: alto - 10, "text-anchor": "end" }, miles(c.pasoMax)));
    g.append(el("path", { class: "linea-val", d: c.val }));
    g.append(el("path", { class: "linea-train", d: c.train })); // encima: los huecos dejan ver la azul
    if (punto.paso >= c.pasoMin) {
      g.append(el("line", { class: "marca", x1: c.x(punto.paso), x2: c.x(punto.paso), y1: arr, y2: alto - abj }));
      g.append(el("circle", { class: "p-val", cx: c.x(punto.paso), cy: c.y(punto.loss_val), r: 6 }));
      g.append(el("circle", { class: "p-train", cx: c.x(punto.paso), cy: c.y(punto.loss_train), r: 5 }));
    }
    this.$("cifras").textContent =
      `Paso ${miles(punto.paso)}: ${miles(punto.trozos_vistos)} trozos vistos. ` +
      `Error en validación ${decimales(punto.loss_val, 3)}, en entrenamiento ${decimales(punto.loss_train, 3)}.`;
    const textos = this.$("textos");
    textos.replaceChildren();
    for (const [comienzo, texto] of Object.entries(punto.textos)) {
      const art = document.createElement("article");
      const h = document.createElement("h4");
      h.textContent = `«${comienzo}»`;
      const p = document.createElement("p");
      p.textContent = texto;
      art.append(h, p);
      textos.append(art);
    }
  }
}

if (!customElements.get("mini-gpt-demo")) customElements.define("mini-gpt-demo", MiniGPTDemo);
export { MiniGPTDemo };
