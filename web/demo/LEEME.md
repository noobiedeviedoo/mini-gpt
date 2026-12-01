# Demo `<mini-gpt-demo>`

Componente web (sin librerías) con cuatro partes: escribir, probabilidades, mapa de atención y evolución del entrenamiento. Se ejecuta entero en el navegador.

## Incrustarlo

```html
<mini-gpt-demo modelo="https://noobiedeviedoo.github.io/mini-gpt/modelo"></mini-gpt-demo>
<script type="module" src="https://noobiedeviedoo.github.io/mini-gpt/demo/mini-gpt-demo.js"></script>
```

- `modelo`: carpeta con `modelo.json`, `pesos.bin`, `tokenizador.json` y `evolucion.json`. Si no se indica, usa `../modelo` junto al script.
- El modelo (28 MB) se descarga al pulsar «Escribir» por primera vez, no al abrir la página.
- Las fuentes no se cargan: las pone la página (Space Grotesk, Inter, JetBrains Mono).

## Colores y fuentes

Variables CSS en la etiqueta o en un ancestro: `--mgd-fondo`, `--mgd-superficie`, `--mgd-borde`, `--mgd-texto`, `--mgd-texto-suave`, `--mgd-acento`, `--mgd-acento-texto`, `--mgd-acento-2` (línea del error de entrenamiento), `--mgd-error`, `--mgd-fuente-titulo`, `--mgd-fuente-texto`, `--mgd-fuente-codigo`.

El componente usa Shadow DOM: no toca los estilos de la página ni los recibe.

## Pruebas

```
node web/demo/pruebas/logica.mjs
node web/demo/pruebas/componente.mjs
node web/motor/pruebas/prueba.mjs
```

## Probar en local

`python3 -m http.server 4173 --directory web` y abrir `http://localhost:4173`.
