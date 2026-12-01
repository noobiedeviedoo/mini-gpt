"""Convierte el texto en números y aparta el examen (etapa 3).

- Cada artículo se trocea con el tokenizador y se cierra con <|fin|>, para que
  el modelo aprenda dónde acaba un texto.
- Los artículos se barajan y una parte va al examen (val). Se separa por
  artículos enteros: así el examen es texto que el modelo nunca ha visto.
- Se guardan como listas de números de 2 bytes (uint16), que llegan hasta
  65.535 y sobran para 8.000 trozos.
- Se trocea por bloques y se va escribiendo: así no hace falta tener todos los
  números en memoria (con toda Wikipedia serían decenas de GB).

Uso:
  uv run scripts/preparar_datos.py          # entrenamiento 1: muestra.txt -> train.bin + val.bin
  uv run scripts/preparar_datos.py --entrada corpus.txt --train train2.bin --examen 0
                                            # entrenamiento 2: sin examen propio (usa val.bin)
"""

import argparse
import random
from pathlib import Path

import numpy as np
from tokenizers import Tokenizer

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "datos"
TOKENIZADOR = DATOS / "tokenizador.json"
FIN_DE_TEXTO = "<|fin|>"
SEMILLA = 1234  # misma semilla = mismo reparto cada vez
BLOQUE = 20_000  # artículos que se trocean de una vez


def guardar(ruta: Path, articulos: list[str], tok: Tokenizer, fin: int) -> int:
    total = 0
    with ruta.open("wb") as f:
        for i in range(0, len(articulos), BLOQUE):
            ids = []
            for e in tok.encode_batch(articulos[i : i + BLOQUE]):
                ids.extend(e.ids)
                ids.append(fin)
            np.array(ids, dtype=np.uint16).tofile(f)
            total += len(ids)
            if len(articulos) > BLOQUE:
                print(f"  {ruta.name}: {min(i + BLOQUE, len(articulos)):,} / {len(articulos):,} artículos", flush=True)
    return total


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--entrada", default="muestra.txt", help="texto en datos/")
    p.add_argument("--train", default="train.bin", help="salida de entrenamiento en datos/")
    p.add_argument("--val", default="val.bin", help="salida de examen en datos/")
    p.add_argument("--examen", type=float, default=0.10, help="parte para el examen (0 = sin examen)")
    a = p.parse_args()

    tok = Tokenizer.from_file(str(TOKENIZADOR))
    fin = tok.token_to_id(FIN_DE_TEXTO)
    assert tok.get_vocab_size() < 2**16

    articulos = (DATOS / a.entrada).read_text(encoding="utf-8").split("\n\n")
    articulos = [x for x in articulos if x.strip()]
    random.Random(SEMILLA).shuffle(articulos)
    corte = int(len(articulos) * (1 - a.examen))

    n_train = guardar(DATOS / a.train, articulos[:corte], tok, fin)
    print(f"{len(articulos):,} artículos")
    print(f"entrenamiento: {corte:,} artículos, {n_train:,} trozos -> datos/{a.train}")
    if a.examen == 0:
        return

    n_val = guardar(DATOS / a.val, articulos[corte:], tok, fin)
    print(f"examen:        {len(articulos) - corte:,} artículos, {n_val:,} trozos -> datos/{a.val}")

    # Comprobación: lo guardado se puede volver a leer y da el texto original.
    leido = np.fromfile(DATOS / a.val, dtype=np.uint16)
    primero = leido[: int(np.argmax(leido == fin))].tolist()
    assert tok.decode(primero) == articulos[corte], "el examen no se lee bien"
    print("\nPrimer artículo del examen, leído de vuelta desde los números:")
    print(tok.decode(primero)[:300], "...")


if __name__ == "__main__":
    main()
