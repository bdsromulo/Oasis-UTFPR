# -*- coding: utf-8 -*-
"""Valida a leitura do relatório "Vagas Restantes Após a Matrícula" (Curitiba).

Uso:
    python tools/validate_vagas_restantes.py <relatorio.pdf> <semestre ex: 2024-2>

``parse_vagas_restantes.py`` chama ``validar`` antes de gravar. Erro bloqueia a
importação. Aviso fica registrado e não bloqueia.

Regras aprendidas com 2023/1, 2023/2, 2024/2 e 2026/2 (dezembro de 2026):

V1. O semestre impresso no relatório é o semestre pedido. Erro.
V2. A mesma turma aparece em todo departamento em cuja lista ela está. As cópias
    têm sempre os mesmos números. Cópia com número diferente é erro.
V3. Relatório tirado durante a matrícula não serve. O rodapé do próprio relatório
    avisa que as vagas restantes só valem depois do encerramento. O de 2026/2 foi
    impresso em 13/08/2026 às 11h20 e tem ocupadas em 1 de 2011 turmas só de
    veteranos, contra 2040 de 2045 em 2024/2. Menos da metade das turmas só de
    veteranos com alguma ocupada é erro.
V4. Vaga restante negativa é erro. Nenhum dos relatórios lidos tem.
V5. Linha com cara de turma (turma seguida de quatro números) que o parser não leu
    é erro.
V6. Vagas menos ocupadas deveria dar as restantes. Não dá em turmas agrupadas,
    em que as vagas do grupo ficam numa turma e as ocupadas aparecem em todas (em
    2024/2, ELEX10 S71 e S72, ICSF13 S71 a S74, ELT72A S02 a S23 e outras 20).
    Também não dá em QB71J S01 de 2023/1 e MA70H S43 de 2023/2. O app usa as
    restantes como a secretaria publicou. Cada caso é aviso. Mais de 5% das
    turmas é erro.
V7. Menos de 500 turmas é erro. Os relatórios lidos têm entre 1760 e 1864.
"""

import sys
from pathlib import Path

LIMITE_CONTA_ABERTA = 0.05
MINIMO_TURMAS = 500


def validar(lido: dict, semestre: str) -> tuple[list[str], list[str]]:
    erros: list[str] = []
    avisos: list[str] = []

    if lido.get("semestre") != semestre:
        erros.append(f"V1 semestre impresso {lido.get('semestre')} difere do pedido {semestre}")

    turmas: dict[tuple[str, str], dict] = {}
    for l in lido["linhas"]:
        chave = (l["codigo"], l["turma"])
        anterior = turmas.get(chave)
        numeros = (l["calouros"], l["veteranos"], l["ocupadas"], l["restantes"])
        if anterior is None:
            turmas[chave] = l
        elif (anterior["calouros"], anterior["veteranos"], anterior["ocupadas"], anterior["restantes"]) != numeros:
            erros.append(f"V2 {chave[0]} {chave[1]} com números diferentes nas páginas {anterior['pagina']} e {l['pagina']}")

    so_veteranos = [t for t in turmas.values() if t["calouros"] == 0 and t["veteranos"] > 0]
    com_ocupadas = sum(1 for t in so_veteranos if t["ocupadas"] > 0)
    if so_veteranos and com_ocupadas < len(so_veteranos) / 2:
        erros.append(
            f"V3 só {com_ocupadas} de {len(so_veteranos)} turmas de veteranos têm ocupadas. "
            "O relatório parece tirado durante a matrícula."
        )

    for (codigo, turma), t in turmas.items():
        if t["restantes"] < 0:
            erros.append(f"V4 {codigo} {turma} com {t['restantes']} vagas restantes")

    for linha in lido["nao_lidas"]:
        erros.append(f"V5 linha não lida: {linha}")

    conta_aberta = [
        t for t in turmas.values() if t["calouros"] + t["veteranos"] - t["ocupadas"] != t["restantes"]
    ]
    for t in conta_aberta:
        avisos.append(
            f"V6 {t['codigo']} {t['turma']}: {t['calouros'] + t['veteranos']} vagas, "
            f"{t['ocupadas']} ocupadas, {t['restantes']} restantes"
        )
    if turmas and len(conta_aberta) > LIMITE_CONTA_ABERTA * len(turmas):
        erros.append(f"V6 conta não fecha em {len(conta_aberta)} de {len(turmas)} turmas")

    if len(turmas) < MINIMO_TURMAS:
        erros.append(f"V7 só {len(turmas)} turmas lidas")

    return erros, avisos


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    sys.stdout.reconfigure(encoding="utf-8")
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from parse_vagas_restantes import ler_pdf

    lido = ler_pdf(sys.argv[1])
    erros, avisos = validar(lido, sys.argv[2])
    for a in avisos:
        print("AVISO", a)
    for e in erros:
        print("ERRO", e)
    print(f"{len(erros)} erro(s), {len(avisos)} aviso(s)")
    return 1 if erros else 0


if __name__ == "__main__":
    raise SystemExit(main())
