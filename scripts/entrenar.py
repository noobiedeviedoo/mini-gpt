"""Entrena el modelo (etapa 5): el bucle de adivinar y corregir.

En cada paso:
  1. Se cogen LOTE fragmentos de 256 trozos al azar del entrenamiento.
  2. El modelo adivina el siguiente trozo en cada posición.
  3. Se mide el error (loss).
  4. Se calcula hacia dónde mover cada parámetro para reducirlo (backward)
     y se mueven un poquito (optimizador AdamW).

Cada --cada pasos se hace "evaluación":
  - error medio en entrenamiento y en examen (val)
  - el modelo escribe a partir de los 5 comienzos fijos, siempre con el mismo
    sorteo, para comparar su evolución
  - todo se apunta en portfolio/metricas/entrenamiento.jsonl
  - se guarda el progreso en datos/puntos/ (ultimo.pt, mejor.pt, paso0.pt)

Uso:
  uv run scripts/entrenar.py                 # entrenamiento completo
  uv run scripts/entrenar.py --reanudar      # sigue desde datos/puntos/ultimo.pt
  uv run scripts/entrenar.py --train train2.bin \
      --metricas portfolio/metricas/entrenamiento2.jsonl --puntos datos/puntos2
                                             # entrenamiento 2: otro texto, mismo examen
"""

import argparse
import json
import math
import time
from pathlib import Path

import numpy as np
import torch
from tokenizers import Tokenizer

from modelo import Config, MiniGPT

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "datos"

COMIENZOS = [
    "La ciudad de",
    "El río",
    "En el año 1950,",
    "La especie",
    "El partido político",
]
TEMPERATURA = 0.8
TROZOS_A_ESCRIBIR = 40
SEMILLA_TEXTOS = 42  # mismo sorteo en cada evaluación: solo cambia el modelo


def argumentos() -> argparse.Namespace:
    p = argparse.ArgumentParser()
    p.add_argument("--pasos", type=int, default=15000)
    p.add_argument("--lote", type=int, default=64, help="fragmentos por paso")
    p.add_argument("--lr", type=float, default=1e-3, help="cuánto se corrige como máximo")
    p.add_argument("--lr-min", type=float, default=1e-4, help="cuánto se corrige al final")
    p.add_argument("--calentamiento", type=int, default=200, help="pasos de subida suave del lr")
    p.add_argument("--cada", type=int, default=500, help="pasos entre evaluaciones")
    p.add_argument("--lotes-eval", type=int, default=50, help="lotes para medir el error medio")
    p.add_argument("--sin-compilar", action="store_true", help="no usar torch.compile")
    p.add_argument("--reanudar", action="store_true")
    p.add_argument("--train", default="train.bin", help="datos de entrenamiento en datos/")
    p.add_argument("--val", default="val.bin", help="datos de examen en datos/")
    p.add_argument("--metricas", type=Path, default=RAIZ / "portfolio" / "metricas" / "entrenamiento.jsonl")
    p.add_argument("--puntos", type=Path, default=DATOS / "puntos")
    return p.parse_args()


def ritmo_aprendizaje(paso: int, a: argparse.Namespace) -> float:
    """Sube poco a poco al principio (el modelo aún es caótico y un paso grande lo
    desestabiliza) y luego baja suave hasta lr-min (al final se afina con pasos
    pequeños). La bajada tiene forma de medio coseno."""
    if paso < a.calentamiento:
        return a.lr * (paso + 1) / a.calentamiento
    avance = (paso - a.calentamiento) / max(1, a.pasos - a.calentamiento)
    return a.lr_min + 0.5 * (a.lr - a.lr_min) * (1 + math.cos(math.pi * min(1.0, avance)))


def main() -> None:
    a = argumentos()
    torch.manual_seed(1234)
    dispositivo = "cuda" if torch.cuda.is_available() else "cpu"
    torch.backends.cuda.matmul.allow_tf32 = True

    c = Config()
    tok = Tokenizer.from_file(str(DATOS / "tokenizador.json"))
    # Se cargan enteros en memoria (55 MB el 1; 2,2 GB el 2). Leerlos del disco con
    # np.memmap provocó un cierre de golpe (segfault) en el primer entrenamiento.
    datos = {
        "train": np.fromfile(DATOS / a.train, dtype=np.uint16),
        "val": np.fromfile(DATOS / a.val, dtype=np.uint16),
    }

    def lote(parte: str) -> tuple[torch.Tensor, torch.Tensor]:
        d = datos[parte]
        inicios = np.random.randint(0, len(d) - c.contexto - 1, a.lote)
        x = np.stack([d[i : i + c.contexto] for i in inicios]).astype(np.int64)
        y = np.stack([d[i + 1 : i + 1 + c.contexto] for i in inicios]).astype(np.int64)
        return (
            torch.from_numpy(x).pin_memory().to(dispositivo, non_blocking=True),
            torch.from_numpy(y).pin_memory().to(dispositivo, non_blocking=True),
        )

    modelo = MiniGPT(c).to(dispositivo)
    # Weight decay (0.1): empuja los parámetros grandes hacia cero; otra ayuda
    # contra memorizar. Solo se aplica a las matrices, no a sesgos ni normas.
    matrices = [p for p in modelo.parameters() if p.dim() >= 2]
    resto = [p for p in modelo.parameters() if p.dim() < 2]
    optimizador = torch.optim.AdamW(
        [{"params": matrices, "weight_decay": 0.1}, {"params": resto, "weight_decay": 0.0}],
        lr=a.lr,
        betas=(0.9, 0.95),
        fused=dispositivo == "cuda",
    )

    paso_inicial, mejor_val = 0, float("inf")
    a.puntos.mkdir(parents=True, exist_ok=True)
    a.metricas.parent.mkdir(parents=True, exist_ok=True)
    if a.reanudar:
        punto = torch.load(a.puntos / "ultimo.pt", map_location=dispositivo)
        modelo.load_state_dict(punto["modelo"])
        optimizador.load_state_dict(punto["optimizador"])
        paso_inicial, mejor_val = punto["paso"] + 1, punto["mejor_val"]
        print(f"Reanudando desde el paso {paso_inicial}")
    elif a.metricas.exists():
        raise SystemExit(
            f"{a.metricas} ya existe. Usa --reanudar, o muévelo si quieres empezar de cero."
        )

    # El modelo compilado es más rápido para entrenar; para evaluar y escribir
    # se usa el normal (comparten los mismos parámetros).
    entrenable = modelo if a.sin_compilar else torch.compile(modelo)

    def guardar(nombre: str, paso: int) -> None:
        torch.save(
            {
                "modelo": modelo.state_dict(),
                "optimizador": optimizador.state_dict(),
                "config": c.__dict__,
                "paso": paso,
                "mejor_val": mejor_val,
            },
            a.puntos / nombre,
        )

    @torch.no_grad()
    def evaluar(paso: int, segundos: float) -> float:
        modelo.eval()
        errores = {}
        for parte in ("train", "val"):
            total = 0.0
            for _ in range(a.lotes_eval):
                x, y = lote(parte)
                with torch.autocast(dispositivo, dtype=torch.bfloat16):
                    _, loss = modelo(x, y)
                total += loss.item()
            errores[parte] = total / a.lotes_eval

        textos = {}
        with torch.random.fork_rng(devices=[dispositivo] if dispositivo == "cuda" else []):
            torch.manual_seed(SEMILLA_TEXTOS)
            for comienzo in COMIENZOS:
                ids = torch.tensor([tok.encode(comienzo).ids], device=dispositivo)
                salida = modelo.generar(ids, TROZOS_A_ESCRIBIR, TEMPERATURA)
                textos[comienzo] = tok.decode(salida[0].tolist())
        modelo.train()

        registro = {
            "paso": paso,
            "trozos_vistos": paso * a.lote * c.contexto,
            "loss_train": round(errores["train"], 4),
            "loss_val": round(errores["val"], 4),
            "lr": ritmo_aprendizaje(paso, a),
            "segundos": round(segundos),
            "textos": textos,
        }
        with a.metricas.open("a", encoding="utf-8") as f:
            f.write(json.dumps(registro, ensure_ascii=False) + "\n")
        print(
            f"\n== paso {paso}: error entrenamiento {errores['train']:.3f} | "
            f"examen {errores['val']:.3f}\n   {textos[COMIENZOS[0]]!r}\n"
        )
        return errores["val"]

    modelo.train()
    t0 = time.time()
    t_tramo = t0
    for paso in range(paso_inicial, a.pasos + 1):
        if paso % a.cada == 0 or paso == a.pasos:
            val = evaluar(paso, time.time() - t0)
            if paso == 0:
                guardar("paso0.pt", paso)
            if val < mejor_val:
                mejor_val = val
                guardar("mejor.pt", paso)
            guardar("ultimo.pt", paso)
            if paso == a.pasos:
                break

        lr = ritmo_aprendizaje(paso, a)
        for grupo in optimizador.param_groups:
            grupo["lr"] = lr

        x, y = lote("train")
        with torch.autocast(dispositivo, dtype=torch.bfloat16):
            _, loss = entrenable(x, y)
        optimizador.zero_grad(set_to_none=True)
        loss.backward()
        # Si un lote raro da un empujón enorme, se recorta para no romper lo aprendido.
        torch.nn.utils.clip_grad_norm_(modelo.parameters(), 1.0)
        optimizador.step()

        if paso % 50 == 0:
            ahora = time.time()
            ms = (ahora - t_tramo) / (50 if paso > paso_inicial else 1) * 1000
            t_tramo = ahora
            falta = (a.pasos - paso) * ms / 1000 / 60
            print(f"paso {paso:>6} | error {loss.item():.3f} | lr {lr:.2e} | {ms:.0f} ms/paso | faltan ~{falta:.0f} min")

    print(f"\nTerminado en {(time.time() - t0) / 60:.0f} min. Mejor error de examen: {mejor_val:.3f}")


if __name__ == "__main__":
    main()
