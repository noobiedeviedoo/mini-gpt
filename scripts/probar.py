"""Pide al modelo entrenado que continúe textos (etapa 6).

Uso:
  uv run scripts/probar.py                          # los 5 comienzos fijos, 5 sorteos cada uno
  uv run scripts/probar.py "Madrid es"              # un comienzo propio
  uv run scripts/probar.py "Madrid es" -t 0.5 -n 3  # más prudente, 3 sorteos
  uv run scripts/probar.py --top-p 0.9 --penalizacion 1.2   # con ayudas al sorteo
  uv run scripts/probar.py --punto paso0.pt         # el modelo sin entrenar
  uv run scripts/probar.py --puntos puntos2         # el modelo del entrenamiento 2

Temperatura (-t): por debajo de 1, el modelo se arriesga menos (más
coherente, pero más repetitivo); por encima de 1, se arriesga más (más
variado, pero más caótico).

Top-p (--top-p): solo se sortea entre los trozos más probables que suman ese
porcentaje; corta la "cola" de trozos improbables (palabras inventadas).
Penalización (--penalizacion): baja la fuerza de los trozos que ya han salido;
frena los bucles. 1.0 = sin penalización.

Por defecto se usa la forma de evaluar fijada en PROYECTO.md: temperatura 0,7,
5 sorteos por comienzo, top-p 0,9 y penalización 1,2. Sin ayudas:
--top-p 1 --penalizacion 1.
"""

import argparse
from pathlib import Path

import torch
from tokenizers import Tokenizer

from entrenar import COMIENZOS
from modelo import Config, MiniGPT

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "datos"


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("comienzos", nargs="*", help="textos a continuar (por defecto, los 5 fijos)")
    p.add_argument("--punto", default="mejor.pt", help="modelo guardado en la carpeta de puntos")
    p.add_argument("--puntos", default="puntos", help="carpeta dentro de datos/ (puntos2 = entrenamiento 2)")
    p.add_argument("-t", "--temperatura", type=float, default=0.7)
    p.add_argument("-n", "--sorteos", type=int, default=5, help="continuaciones por comienzo")
    p.add_argument("--top-p", type=float, default=0.9, help="1.0 = sin top-p")
    p.add_argument("--penalizacion", type=float, default=1.2, help="1.0 = sin penalización")
    p.add_argument("--trozos", type=int, default=40, help="trozos a escribir")
    p.add_argument("--semilla", type=int, default=7)
    a = p.parse_args()

    dispositivo = "cuda" if torch.cuda.is_available() else "cpu"
    punto = torch.load(DATOS / a.puntos / a.punto, map_location=dispositivo)
    modelo = MiniGPT(Config(**punto["config"])).to(dispositivo)
    modelo.load_state_dict(punto["modelo"])
    modelo.eval()
    tok = Tokenizer.from_file(str(DATOS / "tokenizador.json"))
    torch.manual_seed(a.semilla)

    print(
        f"Modelo: {a.puntos}/{a.punto} (paso {punto['paso']}) | temperatura {a.temperatura} | "
        f"top-p {a.top_p} | penalización {a.penalizacion} | semilla {a.semilla}\n"
    )
    for comienzo in a.comienzos or COMIENZOS:
        ids = torch.tensor([tok.encode(comienzo).ids], device=dispositivo)
        print(f"== {comienzo}")
        for n in range(1, a.sorteos + 1):
            salida = modelo.generar(ids, a.trozos, a.temperatura, a.top_p, a.penalizacion)[0].tolist()
            texto = tok.decode(salida).replace("\n", " ⏎ ")
            print(f"  {n}. {texto}")
        print()


if __name__ == "__main__":
    main()
