"""Convierte la muestra en números y aparta el examen (etapa 3).

- Cada artículo se trocea con el tokenizador y se cierra con <|fin|>, para que
  el modelo aprenda dónde acaba un texto.
- Los artículos se barajan y el 10 % va al examen (val). Se separa por
  artículos enteros: así el examen es texto que el modelo nunca ha visto.
- Se guardan como listas de números de 2 bytes (uint16), que llegan hasta
  65.535 y sobran para 8.000 trozos.

Uso:  uv run scripts/preparar_datos.py
"""

import random
from pathlib import Path

import numpy as np
from tokenizers import Tokenizer

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "datos"
MUESTRA = DATOS / "muestra.txt"
TOKENIZADOR = DATOS / "tokenizador.json"
FIN_DE_TEXTO = "<|fin|>"
PARTE_EXAMEN = 0.10
SEMILLA = 1234  # misma semilla = mismo reparto cada vez


def guardar(nombre: str, articulos: list[list[int]], fin: int) -> int:
    ids = [i for art in articulos for i in (*art, fin)]
    np.array(ids, dtype=np.uint16).tofile(DATOS / nombre)
    return len(ids)


def main() -> None:
    tok = Tokenizer.from_file(str(TOKENIZADOR))
    fin = tok.token_to_id(FIN_DE_TEXTO)
    assert tok.get_vocab_size() < 2**16

    articulos = MUESTRA.read_text(encoding="utf-8").split("\n\n")
    articulos = [a for a in articulos if a.strip()]
    random.Random(SEMILLA).shuffle(articulos)

    codificados = [e.ids for e in tok.encode_batch(articulos)]
    corte = int(len(codificados) * (1 - PARTE_EXAMEN))
    n_train = guardar("train.bin", codificados[:corte], fin)
    n_val = guardar("val.bin", codificados[corte:], fin)

    print(f"{len(articulos)} artículos")
    print(f"entrenamiento: {corte} artículos, {n_train:,} trozos -> datos/train.bin")
    print(f"examen:        {len(codificados) - corte} artículos, {n_val:,} trozos -> datos/val.bin")

    # Comprobación: lo guardado se puede volver a leer y da el texto original.
    leido = np.fromfile(DATOS / "val.bin", dtype=np.uint16)
    primero = leido[: list(leido).index(fin)].tolist()
    assert tok.decode(primero) == articulos[corte], "el examen no se lee bien"
    print("\nPrimer artículo del examen, leído de vuelta desde los números:")
    print(tok.decode(primero)[:300], "...")


if __name__ == "__main__":
    main()
