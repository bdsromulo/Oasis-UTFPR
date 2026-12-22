"""Gera data/formas-letras.json, a tabela de medidas que lê letra desenhada (TASK-107).

O Microsoft Print to PDF grava cada letra como desenho, sem texto. O contorno que ele grava
tem a mesma sequência de traços da fonte. `src/domain/historico/contornos.ts` usa essa
sequência e as medidas de cada contorno para descobrir a letra.

Só as medidas vão para o repositório. O desenho da fonte fica de fora, porque Verdana, Arial,
Times, Tahoma e Segoe UI são fontes comerciais. Com a tabela não dá para refazer a letra.

Formato, por fonte e por letra:
  [traços, avanço, [x0, y0, x1, y1, cx, cy, inclinação], ...um bloco por contorno]

- traços: m (início), l (reta), c (curva), h (fim). Repetição vira número ("c8").
- medidas em milésimos do corpo da fonte. A inclinação é a covariância entre x e y do
  contorno, em décimos de milésimo. É ela que separa "/" de "\\" e "ó" de "ò".

Uso (no Windows, que tem as fontes):
  python tools/gerar_formas_letras.py [pasta das fontes] [saída]
"""
import json
import re
import sys
from pathlib import Path

from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

FONTES = {
    "verdana": "verdana.ttf",
    "verdana-negrito": "verdanab.ttf",
    "verdana-italico": "verdanai.ttf",
    "verdana-negrito-italico": "verdanaz.ttf",
    "arial": "arial.ttf",
    "arial-negrito": "arialbd.ttf",
    "times": "times.ttf",
    "times-negrito": "timesbd.ttf",
    "tahoma": "tahoma.ttf",
    "tahoma-negrito": "tahomabd.ttf",
    "segoe": "segoeui.ttf",
    "segoe-negrito": "segoeuib.ttf",
}

# Só o que um histórico em português usa. Sinal raro com forma de letra comum fica de fora
# ("¡" tem a forma de "i" e "|" tem a forma da borda da tabela).
LETRAS = (
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    "ÀÁÂÃÇÈÉÊÍÓÔÕÖÚÜÑàáâãçèéêíóôõöúüñ"
    "!\"#$%&'()*+,-./:;<=>?@[]_ºª§–—“”‘’•"
)
PARTES_DA_CURVA = (0.25, 0.5, 0.75, 1)


def contornos(fonte, letra):
    """Traços e pontos de cada contorno, com as curvas amostradas em quatro partes."""
    nome = fonte.getBestCmap().get(ord(letra))
    if nome is None:
        return None
    glifos = fonte.getGlyphSet()
    caneta = DecomposingRecordingPen(glifos)
    glifos[nome].draw(caneta)
    saida, tracos, pontos = [], "", []
    for operacao, args in caneta.value:
        if operacao == "moveTo":
            tracos, pontos = "m", [args[0]]
        elif operacao == "lineTo":
            tracos += "l"
            pontos.append(args[0])
        elif operacao == "qCurveTo":
            controles, fim = args[:-1], args[-1]
            for i, c in enumerate(controles):
                seguinte = controles[i + 1] if i + 1 < len(controles) else None
                destino = fim if seguinte is None else ((c[0] + seguinte[0]) / 2, (c[1] + seguinte[1]) / 2)
                inicio = pontos[-1]
                for t in PARTES_DA_CURVA:
                    pontos.append(
                        tuple((1 - t) ** 2 * inicio[k] + 2 * t * (1 - t) * c[k] + t * t * destino[k] for k in (0, 1))
                    )
                tracos += "c"
        else:
            # A impressora sempre fecha o contorno com uma reta quando ele termina longe do início.
            if pontos[-1] != pontos[0]:
                tracos += "l"
            saida.append((tracos + "h", pontos))
    return saida, glifos[nome].width


def medidas(pontos, corpo):
    """Caixa, centro de massa e inclinação do contorno."""
    p = [(x / corpo, y / corpo) for x, y in pontos]
    area = sx = sy = sxy = 0.0
    for (ax, ay), (bx, by) in zip(p, p[1:] + p[:1]):
        k = ax * by - bx * ay
        area += k
        sx += k * (ax + bx)
        sy += k * (ay + by)
        sxy += k * (ax * by + 2 * ax * ay + 2 * bx * by + bx * ay)
    if abs(area) < 1e-9:
        return None
    cx, cy = sx / (3 * area), sy / (3 * area)
    xs, ys = [q[0] for q in p], [q[1] for q in p]
    milesimos = [round(v * 1000) for v in (min(xs), min(ys), max(xs), max(ys), cx, cy)]
    return milesimos + [round((sxy / (12 * area) - cx * cy) * 10000)]


def resumir(tracos):
    return re.sub(r"(.)\1+", lambda m: f"{m[1]}{len(m[0])}", tracos)


def gerar(pasta):
    tabela = {}
    for nome, arquivo in FONTES.items():
        fonte = TTFont(Path(pasta) / arquivo)
        corpo = fonte["head"].unitsPerEm
        tabela[nome] = {}
        for letra in LETRAS:
            achado = contornos(fonte, letra)
            if not achado:
                continue
            lista, avanco = achado
            blocos = [medidas(pontos, corpo) for _, pontos in lista]
            if not blocos or None in blocos:
                raise SystemExit(f"Contorno vazio em {nome}, letra {letra!r}")
            tabela[nome][letra] = [resumir("".join(t for t, _ in lista)), round(avanco / corpo * 1000), *blocos]
    return tabela


def main():
    pasta = sys.argv[1] if len(sys.argv) > 1 else "C:/Windows/Fonts"
    saida = Path(sys.argv[2] if len(sys.argv) > 2 else "data/formas-letras.json")
    tabela = gerar(pasta)
    linhas = []
    for nome, letras in tabela.items():
        itens = ",\n".join(
            f"{json.dumps(letra, ensure_ascii=False)}:{json.dumps(v, separators=(',', ':'))}" for letra, v in letras.items()
        )
        linhas.append(f'"{nome}":{{\n{itens}\n}}')
    saida.write_text("{\n" + ",\n".join(linhas) + "\n}\n", encoding="utf-8", newline="\n")
    print({nome: len(letras) for nome, letras in tabela.items()}, f"{saida.stat().st_size / 1024:.0f} KiB")


if __name__ == "__main__":
    main()
