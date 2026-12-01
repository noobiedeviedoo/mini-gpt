"""Prepara el texto del entrenamiento 2: toda la Wikipedia en español, mejor limpia.

Usa la misma limpieza que preparar_muestra.py y añade dos filtros:
  1. Quita las líneas con huecos de plantilla ("edificado entre el y .",
     "Cuenta con , lo que..."): la copia de Wikipedia perdió fechas y cifras.
  2. Limita los artículos hechos en serie con el mismo molde ("X es un pueblo
     ubicado en el condado de X..."): como mucho --max-por-molde por trozo de
     Wikipedia, unos 120 en total.

Por defecto deja fuera el trozo 4, del que sale el examen (val.bin) del
entrenamiento 1: así el modelo nuevo no ve el examen y los dos se pueden
comparar con las mismas preguntas.

Uso:  uv run scripts/preparar_corpus.py
"""

import argparse
import collections
import re
import shutil
import urllib.request
from multiprocessing import Pool
from pathlib import Path

import pyarrow.parquet as pq

from preparar_muestra import MIN_CARACTERES_ARTICULO, limpiar

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "datos"
CRUDO = DATOS / "crudo"
PARTES = DATOS / "corpus_partes"
URL = (
    "https://huggingface.co/datasets/wikimedia/wikipedia/resolve/main/"
    "20231101.es/train-{:05d}-of-00013.parquet"
)
N_TROZOS = 13

# Una preposición o verbo seguido directamente de puntuación, o paréntesis
# vacíos: ahí había una fecha o una cifra que se perdió.
HUECO = re.compile(
    r"\b(de|en|a|con|entre|es|y|del|por|son|tiene|había)\s+[,.;:)]|\(\s*\)|\(\s*[,;]"
)
# Para el molde, las palabras con mayúscula o números se cambian por X.
NOMBRE_O_NUMERO = re.compile(r"^[A-ZÁÉÍÓÚÑ0-9]|\d")


def molde(texto: str) -> str:
    """Las 14 primeras palabras del artículo, con nombres y números cambiados por X."""
    palabras = texto.split("\n", 1)[0].split()[:14]
    return " ".join("X" if NOMBRE_O_NUMERO.search(p) else p.lower() for p in palabras)


def archivo_trozo(i: int) -> Path:
    destino = CRUDO / f"eswiki-{i:05d}.parquet"
    if not destino.exists():
        CRUDO.mkdir(parents=True, exist_ok=True)
        print(f"Descargando trozo {i}...")
        tmp = destino.with_suffix(".part")
        urllib.request.urlretrieve(URL.format(i), tmp)
        tmp.rename(destino)
    return destino


def procesar(tarea: tuple[int, int]) -> collections.Counter:
    i, max_por_molde = tarea
    cuenta = collections.Counter()
    por_molde = collections.Counter()
    textos = pq.read_table(archivo_trozo(i), columns=["text"]).column("text").to_pylist()
    with (PARTES / f"parte-{i:02d}.txt").open("w", encoding="utf-8") as f:
        for texto in textos:
            cuenta["leidos"] += 1
            lineas = limpiar(texto).split("\n") if texto else []
            buenas = [l for l in lineas if l and not HUECO.search(l)]
            cuenta["lineas_hueco"] += sum(1 for l in lineas if l) - len(buenas)
            limpio = "\n".join(buenas)
            if len(limpio) < MIN_CARACTERES_ARTICULO:
                cuenta["cortos"] += 1
                continue
            m = molde(limpio)
            por_molde[m] += 1
            if por_molde[m] > max_por_molde:
                cuenta["en_serie"] += 1
                continue
            f.write(limpio + "\n\n")
            cuenta["guardados"] += 1
            cuenta["bytes"] += len(limpio.encode("utf-8")) + 2
    return cuenta


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--excluir", type=int, nargs="*", default=[4], help="trozos que no se usan")
    p.add_argument("--max-por-molde", type=int, default=10, help="artículos por molde y trozo")
    p.add_argument("--procesos", type=int, default=8)
    p.add_argument("--salida", type=Path, default=DATOS / "corpus.txt")
    a = p.parse_args()

    trozos = [i for i in range(N_TROZOS) if i not in a.excluir]
    for i in trozos:  # descargas una a una, antes de repartir el trabajo
        archivo_trozo(i)
    PARTES.mkdir(parents=True, exist_ok=True)
    with Pool(a.procesos) as pool:
        cuentas = pool.map(procesar, [(i, a.max_por_molde) for i in trozos])
    total = sum(cuentas, collections.Counter())

    with a.salida.open("wb") as salida:
        for i in trozos:
            with (PARTES / f"parte-{i:02d}.txt").open("rb") as parte:
                shutil.copyfileobj(parte, salida)
    shutil.rmtree(PARTES)

    print(f"Trozos usados: {trozos} (fuera: {a.excluir})")
    print(f"Artículos leídos:      {total['leidos']:>10,}")
    print(f"  demasiado cortos:    {total['cortos']:>10,}")
    print(f"  en serie (quitados): {total['en_serie']:>10,}")
    print(f"  guardados:           {total['guardados']:>10,}")
    print(f"Líneas con hueco quitadas: {total['lineas_hueco']:,}")
    print(f"Texto: {total['bytes'] / 1e9:.2f} GB -> {a.salida}")


if __name__ == "__main__":
    main()
