"""Entrena el tokenizador BPE (Byte Pair Encoding) sobre la muestra.

BPE parte de los 256 bytes posibles y va fundiendo la pareja de trozos más
frecuente del texto hasta llegar al tamaño de vocabulario pedido. Al trabajar
sobre bytes, cualquier carácter (chino, emoji...) se puede representar.

Uso:  uv run scripts/entrenar_tokenizador.py [--vocab 8000]
"""

import argparse
from pathlib import Path

from tokenizers import Tokenizer, decoders, models, pre_tokenizers, trainers

RAIZ = Path(__file__).resolve().parent.parent
MUESTRA = RAIZ / "datos" / "muestra.txt"
SALIDA = RAIZ / "datos" / "tokenizador.json"

# Marca que separará un artículo del siguiente al preparar los datos (etapa 3).
FIN_DE_TEXTO = "<|fin|>"

FRASES_PRUEBA = [
    "La casa que compré en Valladolid es rojiza y está cerca del ayuntamiento.",
    "El río Ebro nace en Cantabria y desemboca en el mar Mediterráneo.",
    "En 1492, Cristóbal Colón llegó a América con tres carabelas.",
]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--vocab", type=int, default=8000, help="trozos distintos")
    args = parser.parse_args()

    tok = Tokenizer(models.BPE())
    tok.pre_tokenizer = pre_tokenizers.ByteLevel(add_prefix_space=False)
    tok.decoder = decoders.ByteLevel()
    entrenador = trainers.BpeTrainer(
        vocab_size=args.vocab,
        special_tokens=[FIN_DE_TEXTO],
        initial_alphabet=pre_tokenizers.ByteLevel.alphabet(),
        show_progress=False,
    )
    tok.train([str(MUESTRA)], entrenador)
    tok.save(str(SALIDA))
    print(f"Tokenizador de {tok.get_vocab_size()} trozos -> {SALIDA}")

    for frase in FRASES_PRUEBA:
        ids = tok.encode(frase).ids
        piezas = [tok.decode([i]) for i in ids]
        assert tok.decode(ids) == frase, "al decodificar no sale el texto original"
        print(f"\n{len(ids):>3} trozos: {'|'.join(piezas)}")
        print(f"    números: {ids[:12]}{' ...' if len(ids) > 12 else ''}")


if __name__ == "__main__":
    main()
