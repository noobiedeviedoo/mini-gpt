"""El modelo: un Transformer de tipo GPT, pequeño (etapa 4).

Recorrido de un texto por el modelo:

  números de los trozos
    -> embeddings: cada trozo pasa a ser una lista de N_EMBD números (su
       "significado") y se le suma otra lista que indica su posición
    -> N_CAPAS bloques, cada uno con:
         1. atención: cada trozo mira a los anteriores y recoge lo que le sirve
         2. MLP: cada trozo "piensa" por su cuenta con lo que ha recogido
    -> salida: para cada posición, una puntuación por cada uno de los 8.000
       trozos posibles; la más alta es la apuesta del modelo para el siguiente

Ejecutar este archivo hace una prueba: cuenta parámetros, mide el error de un
modelo sin entrenar y le hace escribir (debe salir basura).

Uso:  uv run scripts/modelo.py
"""

import math
from dataclasses import dataclass

import torch
import torch.nn as nn
import torch.nn.functional as F


@dataclass
class Config:
    vocab: int = 8000  # trozos distintos del tokenizador
    contexto: int = 256  # cuántos trozos "ve" el modelo de golpe
    n_capas: int = 6  # bloques apilados
    n_cabezas: int = 6  # atenciones en paralelo dentro de cada bloque
    n_embd: int = 384  # números por trozo
    dropout: float = 0.1  # apaga al azar un 10 % al entrenar, para no memorizar


class Atencion(nn.Module):
    """Cada trozo mira a los anteriores (nunca a los siguientes) y mezcla lo que le sirve.

    Cada trozo produce tres cosas:
      - pregunta (q): qué estoy buscando
      - clave (k):    qué ofrezco yo
      - valor (v):    qué información paso si me eligen
    Si la pregunta de un trozo se parece a la clave de otro, le presta atención
    y se queda con buena parte de su valor.
    """

    def __init__(self, c: Config):
        super().__init__()
        assert c.n_embd % c.n_cabezas == 0
        self.n_cabezas = c.n_cabezas
        self.qkv = nn.Linear(c.n_embd, 3 * c.n_embd)  # las tres a la vez
        self.proyeccion = nn.Linear(c.n_embd, c.n_embd)
        self.dropout = c.dropout

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        B, T, C = x.shape  # lotes, posiciones, números por trozo
        q, k, v = self.qkv(x).split(C, dim=2)
        # Partimos en varias cabezas: cada una puede fijarse en cosas distintas
        # (una en el género, otra en el sujeto de la frase...).
        q, k, v = (t.view(B, T, self.n_cabezas, C // self.n_cabezas).transpose(1, 2) for t in (q, k, v))
        # is_causal=True: cada posición solo ve las anteriores. Si viera las
        # siguientes, "adivinar el siguiente trozo" sería copiar la respuesta.
        y = F.scaled_dot_product_attention(
            q, k, v, is_causal=True, dropout_p=self.dropout if self.training else 0.0
        )
        y = y.transpose(1, 2).contiguous().view(B, T, C)
        return F.dropout(self.proyeccion(y), self.dropout, self.training)


class MLP(nn.Module):
    """Red sencilla que procesa cada trozo por separado: se ensancha a 4x y vuelve."""

    def __init__(self, c: Config):
        super().__init__()
        self.red = nn.Sequential(
            nn.Linear(c.n_embd, 4 * c.n_embd),
            nn.GELU(),
            nn.Linear(4 * c.n_embd, c.n_embd),
            nn.Dropout(c.dropout),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.red(x)


class Bloque(nn.Module):
    """Atención + MLP. Las sumas (x = x + ...) dejan pasar la información
    original intacta, y así se pueden apilar muchos bloques sin que se pierda."""

    def __init__(self, c: Config):
        super().__init__()
        self.norma1 = nn.LayerNorm(c.n_embd)
        self.atencion = Atencion(c)
        self.norma2 = nn.LayerNorm(c.n_embd)
        self.mlp = MLP(c)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = x + self.atencion(self.norma1(x))
        x = x + self.mlp(self.norma2(x))
        return x


class MiniGPT(nn.Module):
    def __init__(self, c: Config):
        super().__init__()
        self.config = c
        self.emb_trozo = nn.Embedding(c.vocab, c.n_embd)  # qué trozo es
        self.emb_posicion = nn.Embedding(c.contexto, c.n_embd)  # en qué posición está
        self.dropout = nn.Dropout(c.dropout)
        self.bloques = nn.ModuleList([Bloque(c) for _ in range(c.n_capas)])
        self.norma_final = nn.LayerNorm(c.n_embd)
        self.salida = nn.Linear(c.n_embd, c.vocab, bias=False)
        # La salida reutiliza la tabla de embeddings: "qué significa el trozo 563"
        # y "qué pinta tiene un contexto para que siga el trozo 563" son parecidos.
        # Ahorra 3 millones de parámetros.
        self.salida.weight = self.emb_trozo.weight
        self.apply(self._iniciar)

    @staticmethod
    def _iniciar(m: nn.Module) -> None:
        # Valores iniciales pequeños y al azar: el modelo empieza sin saber nada.
        if isinstance(m, (nn.Linear, nn.Embedding)):
            nn.init.normal_(m.weight, mean=0.0, std=0.02)
        if isinstance(m, nn.Linear) and m.bias is not None:
            nn.init.zeros_(m.bias)

    def n_parametros(self) -> int:
        return sum(p.numel() for p in self.parameters())

    def forward(self, ids: torch.Tensor, objetivo: torch.Tensor | None = None):
        """ids: (lotes, posiciones). Si se da el objetivo (el trozo que de verdad
        venía después en cada posición), devuelve también el error (loss)."""
        B, T = ids.shape
        assert T <= self.config.contexto
        posiciones = torch.arange(T, device=ids.device)
        x = self.dropout(self.emb_trozo(ids) + self.emb_posicion(posiciones))
        for bloque in self.bloques:
            x = bloque(x)
        puntuaciones = self.salida(self.norma_final(x))  # (B, T, vocab)

        loss = None
        if objetivo is not None:
            # Entropía cruzada: cuánto se sorprende el modelo al ver el trozo
            # correcto. Si le daba probabilidad 1, error 0; si casi 0, error alto.
            loss = F.cross_entropy(puntuaciones.view(-1, puntuaciones.size(-1)), objetivo.view(-1))
        return puntuaciones, loss

    @torch.no_grad()
    def generar(
        self,
        ids: torch.Tensor,
        n_nuevos: int,
        temperatura: float = 1.0,
        top_p: float = 1.0,
        penalizacion: float = 1.0,
    ) -> torch.Tensor:
        """Escribe n_nuevos trozos, uno a uno: adivina, añade y vuelve a adivinar.

        Con top_p=1.0 y penalizacion=1.0 es el sorteo simple, sin ayudas.
        """
        for _ in range(n_nuevos):
            ventana = ids[:, -self.config.contexto :]  # solo cabe el contexto
            puntuaciones, _ = self(ventana)
            p = puntuaciones[:, -1, :].float()

            # 1. Penalización por repetir (artículo CTRL, 2019): los trozos que ya
            #    están en el texto pierden fuerza. Dividir una puntuación positiva
            #    o multiplicar una negativa la baja en los dos casos.
            if penalizacion != 1.0:
                previas = p.gather(1, ventana)
                previas = torch.where(previas > 0, previas / penalizacion, previas * penalizacion)
                p = p.scatter(1, ventana, previas)

            # 2. Temperatura: < 1 más prudente y repetitivo, > 1 más creativo y caótico.
            prob = F.softmax(p / temperatura, dim=-1)

            # 3. Top-p: de más a menos probable, se quedan los trozos justos para
            #    sumar top_p; el resto (la "cola" de improbables) queda fuera.
            if top_p < 1.0:
                orden, indices = prob.sort(dim=-1, descending=True)
                acumulada = orden.cumsum(dim=-1)
                fuera = acumulada - orden > top_p  # el primero siempre se queda
                orden = orden.masked_fill(fuera, 0.0)
                prob = torch.zeros_like(prob).scatter(1, indices, orden)
                prob = prob / prob.sum(dim=-1, keepdim=True)

            siguiente = torch.multinomial(prob, num_samples=1)  # sorteo según probabilidad
            ids = torch.cat([ids, siguiente], dim=1)
        return ids


def _prueba() -> None:
    from pathlib import Path

    import numpy as np
    from tokenizers import Tokenizer

    raiz = Path(__file__).resolve().parent.parent
    tok = Tokenizer.from_file(str(raiz / "datos" / "tokenizador.json"))
    dispositivo = "cuda" if torch.cuda.is_available() else "cpu"
    torch.manual_seed(0)

    c = Config()
    modelo = MiniGPT(c).to(dispositivo)
    total = modelo.n_parametros()
    emb = c.vocab * c.n_embd + c.contexto * c.n_embd
    print(f"Parámetros: {total / 1e6:.1f} millones")
    print(f"  embeddings (tabla de trozos + posiciones): {emb / 1e6:.1f} M")
    print(f"  {c.n_capas} bloques: {(total - emb) / 1e6:.1f} M ({(total - emb) / c.n_capas / 1e6:.2f} M cada uno)")

    # Un lote de verdad sacado del entrenamiento: 16 fragmentos de 256 trozos.
    datos = np.fromfile(raiz / "datos" / "train.bin", dtype=np.uint16)
    inicios = torch.randint(len(datos) - c.contexto - 1, (16,))
    x = torch.stack([torch.from_numpy(datos[i : i + c.contexto].astype(np.int64)) for i in inicios])
    y = torch.stack([torch.from_numpy(datos[i + 1 : i + 1 + c.contexto].astype(np.int64)) for i in inicios])
    modelo.eval()
    _, loss = modelo(x.to(dispositivo), y.to(dispositivo))
    print(f"\nError (loss) sin entrenar: {loss.item():.2f}")
    print(f"Error de adivinar al azar entre {c.vocab}: ln({c.vocab}) = {math.log(c.vocab):.2f}")

    inicio = torch.tensor([tok.encode("La ciudad de").ids], device=dispositivo)
    texto = tok.decode(modelo.generar(inicio, 30)[0].tolist())
    print(f"\nSin entrenar, escribe: {texto!r}")


if __name__ == "__main__":
    _prueba()
