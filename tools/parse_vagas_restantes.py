# -*- coding: utf-8 -*-
"""Lê o relatório "Vagas Restantes Após a Matrícula" da secretaria de Curitiba.

Uso:
    python tools/parse_vagas_restantes.py <relatorio.pdf> <semestre ex: 2024-2> [saida.json]

Saída padrão: ``data/vagas-restantes/curitiba/<semestre>.json``. O arquivo só é
gravado se ``validate_vagas_restantes.validar`` não achar erro.

O relatório é o que a secretaria publica para a inclusão. Ele lista, por turma, as
vagas de calouros e de veteranos, as ocupadas e as que sobraram depois da
matrícula. O app usa as que sobraram para dizer ao aluno se a matéria costuma
abrir vaga na inclusão (pedido do dono em 21/12/2026). Os PDFs ficam fora do
repositório. Os usados estão no Drive do projeto, em "Materiais de Fase de
Inclusão", e vieram destes endereços públicos.

- 2023/1: https://antigo.utfpr.edu.br/secretaria/curitiba/arquivos/copy3_of_MapadeVagas.pdf
- 2023/2: https://antigo.utfpr.edu.br/secretaria/curitiba/arquivos/mapas-de-vagas.pdf
- 2024/2: https://www.utfpr.edu.br/secretaria/curitiba/mapa-de-vagas-2024-2-1-1-_compressed-2.pdf/@@download/file

O PDF de 2026/2 (vagas-restantes_2026-2.pdf) não entra. Ele foi impresso durante a
matrícula e traz as ocupadas de veteranos zeradas. A regra V3 do validador o recusa.

Leitura. O texto de cada página sai linha a linha. A linha que abre uma disciplina
traz código, nome, turma e os quatro números. As turmas seguintes da mesma
disciplina vêm sem código. O nome pode quebrar em mais linhas, que são ignoradas.
Quando o nome ocupa três linhas, a segunda turma cai no fim do nome, na mesma
linha (CAART02 de 2023/1, DIN75E e ES7AK de 2024/2), e é lida como turma da
disciplina anterior.
A mesma turma aparece em todo departamento em cuja lista ela está, sempre com os
mesmos números (regra V2 do validador).
"""

import json
import os
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

# Código da disciplina, nome, turma, vagas de calouros, de veteranos, ocupadas, restantes.
LINHA_NOVA = re.compile(r"^([A-Z][A-Z0-9]{3,7}) (.+?) ([A-Z]{1,2}\d{1,3}) (\d+) (\d+) (\d+) (-?\d+)\b")
# Outra turma da disciplina da linha anterior. Pode vir depois do fim do nome,
# quando o nome quebra em três linhas e a segunda turma cai na última delas
# ("Contrabaixo Acústico 1 S02 0 20 8 12" em CAART02 de 2023/1).
LINHA_TURMA = re.compile(r"^(?:.+? )?([A-Z]{1,2}\d{1,3}) (\d+) (\d+) (\d+) (-?\d+)\b")
# Qualquer trecho com cara de turma e quatro números. Serve para achar linha não lida.
PARECE_TURMA = re.compile(r"\b[A-Z]{1,2}\d{1,3} \d+ \d+ \d+ -?\d+\b")
# Endereço público de cada relatório importado, gravado no campo "fonte".
FONTES = {
    "2023-1": "https://antigo.utfpr.edu.br/secretaria/curitiba/arquivos/copy3_of_MapadeVagas.pdf",
    "2023-2": "https://antigo.utfpr.edu.br/secretaria/curitiba/arquivos/mapas-de-vagas.pdf",
    "2024-2": "https://www.utfpr.edu.br/secretaria/curitiba/mapa-de-vagas-2024-2-1-1-_compressed-2.pdf/@@download/file",
}
SEMESTRE_NO_PDF = re.compile(r"Vagas Restantes Após a Matrícula(?: - )?\s*([12])/(\d{4})")


def ler_pdf(caminho: str) -> dict:
    """Devolve o semestre impresso, as linhas de turma e as linhas que pareciam turma e não foram lidas."""
    import pdfplumber

    linhas: list[dict] = []
    nao_lidas: list[str] = []
    semestre = None
    codigo = None
    nome = None
    with pdfplumber.open(caminho) as pdf:
        for numero, pagina in enumerate(pdf.pages, start=1):
            texto = pagina.extract_text() or ""
            if semestre is None:
                achado = SEMESTRE_NO_PDF.search(texto.replace("\n", " "))
                if achado:
                    semestre = f"{achado[2]}-{achado[1]}"
            for bruta in texto.splitlines():
                linha = bruta.strip()
                m = LINHA_NOVA.match(linha)
                if m:
                    codigo, nome = m[1], m[2]
                    linhas.append(_turma(codigo, nome, m[3], m[4], m[5], m[6], m[7], numero))
                    continue
                m = LINHA_TURMA.match(linha)
                if m and codigo:
                    linhas.append(_turma(codigo, nome, m[1], m[2], m[3], m[4], m[5], numero))
                    continue
                if PARECE_TURMA.search(linha):
                    nao_lidas.append(f"p. {numero}: {linha}")
    return {"semestre": semestre, "linhas": linhas, "nao_lidas": nao_lidas}


def _turma(codigo, nome, turma, cal, vet, ocup, rest, pagina) -> dict:
    return {
        "codigo": codigo,
        "nome": nome,
        "turma": turma,
        "calouros": int(cal),
        "veteranos": int(vet),
        "ocupadas": int(ocup),
        "restantes": int(rest),
        "pagina": pagina,
    }


def montar_saida(semestre: str, linhas: list[dict], fonte: str) -> dict:
    """Uma entrada por turma, sem as repetições entre departamentos.

    Cada turma vira [vagas, ocupadas, restantes], com vagas = calouros + veteranos.
    """
    disciplinas: dict[str, dict[str, list[int]]] = {}
    for l in linhas:
        turmas = disciplinas.setdefault(l["codigo"], {})
        turmas[l["turma"]] = [l["calouros"] + l["veteranos"], l["ocupadas"], l["restantes"]]
    return {
        "semestre": semestre,
        "campus": "curitiba",
        "fonte": fonte,
        "disciplinas": {c: dict(sorted(t.items())) for c, t in sorted(disciplinas.items())},
    }


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    sys.stdout.reconfigure(encoding="utf-8")
    from validate_vagas_restantes import validar

    pdf, semestre = sys.argv[1], sys.argv[2]
    saida = Path(sys.argv[3]) if len(sys.argv) > 3 else RAIZ / "data" / "vagas-restantes" / "curitiba" / f"{semestre}.json"
    lido = ler_pdf(pdf)
    erros, avisos = validar(lido, semestre)
    for a in avisos:
        print("AVISO", a)
    for e in erros:
        print("ERRO", e)
    if erros:
        print(f"{len(erros)} erro(s). Nada foi gravado.")
        return 1
    dados = montar_saida(semestre, lido["linhas"], FONTES.get(semestre, os.path.basename(pdf)))
    saida.parent.mkdir(parents=True, exist_ok=True)
    saida.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    turmas = sum(len(t) for t in dados["disciplinas"].values())
    print(f"{semestre}: {len(dados['disciplinas'])} disciplinas, {turmas} turmas -> {saida}")
    return 0


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    raise SystemExit(main())
