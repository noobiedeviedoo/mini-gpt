"""Descarga un trozo de Wikipedia en español y deja una muestra de texto limpio.

Fuente: wikimedia/wikipedia (20231101.es) en Hugging Face. El texto ya viene
sin el formato de Wikipedia; aquí solo se quitan secciones de relleno
(referencias, enlaces...) y líneas que no son prosa.

Uso:  uv run scripts/preparar_muestra.py [--mb 100]
"""

import argparse
import re
import urllib.request
from pathlib import Path

import pyarrow.parquet as pq

URL = (
    "https://huggingface.co/datasets/wikimedia/wikipedia/resolve/main/"
    "20231101.es/train-00004-of-00013.parquet"
)
RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "datos"
CRUDO = DATOS / "crudo" / "eswiki-00004.parquet"
SALIDA = DATOS / "muestra.txt"

# A partir de estos títulos de sección, el resto del artículo es relleno.
CORTE = re.compile(
    r"^(Referencias|Notas|Véase también|Enlaces externos|Bibliografía|"
    r"Fuentes|Notas y referencias|Lecturas adicionales)\s*$",
    re.MULTILINE,
)
MIN_CARACTERES_LINEA = 60  # descarta títulos, listas cortas y restos de tablas
MIN_CARACTERES_ARTICULO = 500


def descargar() -> None:
    if CRUDO.exists():
        print(f"Ya descargado: {CRUDO}")
        return
    CRUDO.parent.mkdir(parents=True, exist_ok=True)
    print(f"Descargando {URL} ...")
    tmp = CRUDO.with_suffix(".part")
    urllib.request.urlretrieve(URL, tmp)
    tmp.rename(CRUDO)


def limpiar(texto: str) -> str:
    corte = CORTE.search(texto)
    if corte:
        texto = texto[: corte.start()]
    lineas = []
    for linea in texto.splitlines():
        linea = re.sub(r"\s+", " ", linea).strip()
        if len(linea) < MIN_CARACTERES_LINEA:
            continue
        if not linea[-1] in ".!?»\")":  # quiere frases terminadas
            continue
        lineas.append(linea)
    return "\n".join(lineas)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mb", type=float, default=100, help="tamaño máximo de la muestra")
    args = parser.parse_args()
    limite = int(args.mb * 1024 * 1024)

    descargar()
    tabla = pq.read_table(CRUDO, columns=["text"])
    escritos = articulos = 0
    with SALIDA.open("w", encoding="utf-8") as f:
        for texto in tabla.column("text").to_pylist():
            limpio = limpiar(texto)
            if len(limpio) < MIN_CARACTERES_ARTICULO:
                continue
            bloque = limpio + "\n\n"
            tam = len(bloque.encode("utf-8"))
            if escritos + tam > limite:
                break
            f.write(bloque)
            escritos += tam
            articulos += 1
    print(f"{articulos} artículos, {escritos / 1024 / 1024:.1f} MB -> {SALIDA}")


if __name__ == "__main__":
    main()
