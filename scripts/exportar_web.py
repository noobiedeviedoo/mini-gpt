"""Exporta el modelo para la demo web (etapa 8).

Deja en web/modelo/:
  - pesos.bin        todos los parámetros seguidos, en media precisión (fp16)
  - modelo.json      la configuración y dónde empieza cada parámetro en pesos.bin
  - tokenizador.json solo lo que necesita el tokenizador: vocabulario y fusiones
  - evolucion.json   errores y textos de cada evaluación del entrenamiento

Y en web/motor/pruebas/referencia.json, casos calculados con PyTorch para
comprobar que el motor de JavaScript da los mismos resultados.

Uso:  uv run scripts/exportar_web.py [--puntos puntos3] [--metricas entrenamiento3.jsonl]
"""

import argparse
import json
import random
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from tokenizers import Tokenizer

from modelo import Config, MiniGPT

RAIZ = Path(__file__).resolve().parent.parent
DATOS = RAIZ / "datos"
WEB = RAIZ / "web"

TEXTOS_PRUEBA = [
    "La ciudad de",
    "El partido político se concede el primer vice",
    "El río Tamayo se encuentra entre los ríos Tamayo y",
    "¿Qué hora es? —preguntó Ana, mirando el reloj del ayuntamiento.",
]


def exportar_pesos(modelo: MiniGPT, c: Config) -> None:
    indice, trozos, posicion = {}, [], 0
    for nombre, tensor in modelo.state_dict().items():
        if nombre == "salida.weight":  # es la misma tabla que emb_trozo
            continue
        datos = tensor.detach().cpu().to(torch.float16).numpy().ravel()
        indice[nombre] = {"forma": list(tensor.shape), "inicio": posicion}
        trozos.append(datos)
        posicion += datos.size
    np.concatenate(trozos).tofile(WEB / "modelo" / "pesos.bin")
    (WEB / "modelo" / "modelo.json").write_text(
        json.dumps({"config": c.__dict__, "tipo": "float16", "parametros": indice}, indent=1),
        encoding="utf-8",
    )
    print(f"pesos.bin: {posicion:,} parámetros, {posicion * 2 / 1e6:.1f} MB")


def exportar_tokenizador() -> None:
    completo = json.loads((DATOS / "tokenizador.json").read_text(encoding="utf-8"))
    modelo = completo["model"]
    fusiones = [m if isinstance(m, str) else " ".join(m) for m in modelo["merges"]]
    especiales = {t["content"]: t["id"] for t in completo["added_tokens"]}
    salida = {"vocab": modelo["vocab"], "fusiones": fusiones, "especiales": especiales}
    ruta = WEB / "modelo" / "tokenizador.json"
    ruta.write_text(json.dumps(salida, ensure_ascii=False), encoding="utf-8")
    print(f"tokenizador.json: {len(salida['vocab'])} trozos, {len(fusiones)} fusiones, {ruta.stat().st_size / 1e3:.0f} kB")


def exportar_evolucion(metricas: Path) -> None:
    registros = [json.loads(l) for l in metricas.read_text(encoding="utf-8").splitlines() if l.strip()]
    salida = [
        {k: r[k] for k in ("paso", "trozos_vistos", "loss_train", "loss_val", "textos")} for r in registros
    ]
    (WEB / "modelo" / "evolucion.json").write_text(json.dumps(salida, ensure_ascii=False), encoding="utf-8")
    print(f"evolucion.json: {len(salida)} evaluaciones")


def exportar_referencia(modelo: MiniGPT, tok: Tokenizer) -> None:
    """Casos para comprobar el motor de JavaScript.

    Los pesos se redondean a fp16 y se vuelven a fp32, igual que hará el
    navegador: así las diferencias que queden son solo de cálculo.
    """
    with torch.no_grad():
        for p in modelo.parameters():
            p.copy_(p.to(torch.float16).to(torch.float32))
    casos = []
    for texto in TEXTOS_PRUEBA:
        ids = tok.encode(texto).ids
        with torch.no_grad():
            puntuaciones, _ = modelo(torch.tensor([ids]))
        ultima = puntuaciones[0, -1]
        prob = F.softmax(ultima, dim=-1)
        top = prob.topk(10)
        casos.append(
            {
                "texto": texto,
                "ids": ids,
                "puntuaciones_ultima": [round(float(x), 5) for x in ultima],
                "top10": [[int(i), round(float(p), 6)] for p, i in zip(top.values, top.indices)],
            }
        )

    # Tokenización de artículos reales del examen, para comparar trozo a trozo.
    articulos = (DATOS / "muestra.txt").read_text(encoding="utf-8").split("\n\n")
    random.Random(5).shuffle(articulos)
    textos_tok = [a for a in articulos if a.strip()][:300] + ["Hola 🇪🇸 東京 ¿qué tal?  ¡Bien!\n\nAdiós."]
    tokenizacion = [{"texto": t, "ids": tok.encode(t).ids} for t in textos_tok]

    ruta = WEB / "motor" / "pruebas" / "referencia.json"
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(
        json.dumps({"modelo": casos, "tokenizacion": tokenizacion}, ensure_ascii=False), encoding="utf-8"
    )
    print(f"referencia.json: {len(casos)} casos de modelo, {len(tokenizacion)} textos para el tokenizador")


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--puntos", default="puntos3", help="carpeta dentro de datos/")
    p.add_argument("--punto", default="mejor.pt")
    p.add_argument("--metricas", default="entrenamiento3.jsonl", help="archivo en portfolio/metricas/")
    a = p.parse_args()

    punto = torch.load(DATOS / a.puntos / a.punto, map_location="cpu")
    c = Config(**punto["config"])
    modelo = MiniGPT(c)
    modelo.load_state_dict(punto["modelo"])
    modelo.eval()
    tok = Tokenizer.from_file(str(DATOS / "tokenizador.json"))
    (WEB / "modelo").mkdir(parents=True, exist_ok=True)

    print(f"Modelo: {a.puntos}/{a.punto} (paso {punto['paso']})")
    exportar_pesos(modelo, c)
    exportar_tokenizador()
    exportar_evolucion(RAIZ / "portfolio" / "metricas" / a.metricas)
    exportar_referencia(modelo, tok)


if __name__ == "__main__":
    main()
