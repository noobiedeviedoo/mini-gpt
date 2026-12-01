# Decisiones de la fábrica

- 2026-12-01: la demo web es un componente `<mini-gpt-demo>` con Shadow DOM y sin librerías. Motivo: se incrusta en el portfolio sin tocar sus estilos; los colores y fuentes se cambian con variables CSS `--mgd-*`.
- 2026-12-01: el modelo se descarga al pulsar «Escribir» por primera vez, no al abrir la página. Motivo: 28 MB que solo debe pagar quien usa la demo.
- 2026-12-01: GitHub Pages publica la carpeta `web/` con `.github/workflows/pages.yml` en cada push a `main`.
