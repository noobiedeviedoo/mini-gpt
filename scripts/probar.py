"""Pide al modelo entrenado que continúe textos (etapa 6).

Uso:
  uv run scripts/probar.py                          # los 5 comienzos fijos, 3 sorteos cada uno
  uv run scripts/probar.py "Madrid es"              # un comienzo propio
  uv run scripts/probar.py "Madrid es" -t 0.5 -n 5  # más prudente, 5 sorteos
  uv run scripts/probar.py --punto paso0.pt         # el modelo sin entrenar

Temperatura (-t): por debajo de 1, el modelo se arriesga menos (más
coherente, pero más repetitivo); por encima de 1, se arriesga más (más
variado, pero más caótico).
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
    p.add_argument("--punto", default="mejor.pt", help="modelo guardado en datos/puntos/")
    p.add_argument("-t", "--temperatura", type=float, default=0.8)
    p.add_argument("-n", "--sorteos", type=int, default=3, help="continuaciones por comienzo")
    p.add_argument("--trozos", type=int, default=40, help="trozos a escribir")
    p.add_argument("--semilla", type=int, default=7)
    a = p.parse_args()

    dispositivo = "cuda" if torch.cuda.is_available() else "cpu"
    punto = torch.load(DATOS / "puntos" / a.punto, map_location=dispositivo)
    modelo = MiniGPT(Config(**punto["config"])).to(dispositivo)
    modelo.load_state_dict(punto["modelo"])
    modelo.eval()
    tok = Tokenizer.from_file(str(DATOS / "tokenizador.json"))
    torch.manual_seed(a.semilla)

    print(f"Modelo: {a.punto} (paso {punto['paso']}) | temperatura {a.temperatura}\n")
    for comienzo in a.comienzos or COMIENZOS:
        ids = torch.tensor([tok.encode(comienzo).ids], device=dispositivo)
        print(f"== {comienzo}")
        for n in range(1, a.sorteos + 1):
            salida = modelo.generar(ids, a.trozos, a.temperatura)[0].tolist()
            texto = tok.decode(salida).replace("\n", " ⏎ ")
            print(f"  {n}. {texto}")
        print()


if __name__ == "__main__":
    main()
