# -*- coding: utf-8 -*-
"""Cruza a coluna Optativa das Turmas Abertas com as matrizes servidas.

A coluna "Optativa (Observar Equivalências)" lista, por turma, as matrizes em que
aquele código exato é optativo (Matriz:981 Matriz:962 ...). Ela nunca marca
obrigatória nem eletiva e não olha equivalência (ICSV30 marca 981 e não marca 806,
embora a 806 aceite ICSV30 como equivalente de CSV30). Por isso serve como validador
do código próprio, e não como classificador. A auditoria da TASK-91
(docs/pesquisa/revisao-classificacao-materias.md, seções 4.3 e 8.2) achou a fonte
oficial sempre de acordo com ela, e todas as divergências vindo da curadoria.
  O8. Anomalia conhecida da fonte, aceita como aviso. O backup do Grade na Hora
      de 2025/2 da BSI (data/turmas/2025-2.json) publica ICSM49 S73 marcada só
      com 981. A disciplina é optativa própria da 962 (trilha 1088), e os PDFs
      oficiais de 2026/1 e 2026/2 marcam 962 e 981 na mesma turma. parse_gnh.py
      copia a lista de matrizes sem transformá-la, então a falta vem do backup.
      O JSON original saiu do ar (conferido em 18/12/2026), e por isso não há
      texto cru para reauditar. Leitura fiel: o dado fica como publicado.

Não precisa do PDF: lê só os JSON versionados, então roda em toda importação de
matriz ou de oferta e também sobre o que já está no repositório.

Regras, para cada oferta e cada matriz servida (M):
  O1. Código marcado como optativo de M precisa estar em M como disciplina própria.
  O2. Código marcado como optativo de M não pode ser obrigatório em M (conjunto nulo).
  O3. Disciplina própria e optativa de M que aparece na oferta precisa vir marcada
      com M em alguma turma.
  O4. O conjunto de eletivas fica de fora (modelo "Eletiva" ou conjunto com
      "Eletiva" no nome). A coluna não marca eletiva, então não há o que cruzar.
  O5. Disciplina ou equivalência acrescentada pela curadoria ("origem": "curadoria",
      ver tools/aplicar_anotacoes.py) que diverge da coluna vira AVISO, e não erro.
      A curadoria registra o que a fonte não imprime, e a divergência é esperada.
  O6. Backups em HTML do Grade na Hora das engenharias perdem a coluna (lacuna L12
      da revisão). Oferta sem nenhuma marca em nenhuma turma não é cruzada, e sai
      um aviso dizendo isso. Os backups da BSI e do Design preservam a coluna.
  O7. Turmas da mesma disciplina com marcas diferentes viram aviso. A fonte publica
      a marca por turma, e nada garante que todas concordem.

Uso:
  python tools/validate_optativa.py                  # todas as ofertas × todas as matrizes de data/
  python tools/validate_optativa.py <oferta.json>... # só as ofertas indicadas
"""
import glob
import json
import os
import sys

# (arquivo, código, matriz) da regra O8: falta de marca já auditada, vira aviso
FALTAS_CONHECIDAS = {
    ("data/turmas/2025-2.json", "ICSM49", "962"),
}

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DATA = os.path.join(RAIZ, "data")


def carregar(caminho):
    with open(caminho, encoding="utf-8") as f:
        return json.load(f)


def eh_eletiva(disciplina, matriz):
    if disciplina.get("modelo") == "Eletiva":
        return True
    conjunto = matriz["conjuntos"].get(str(disciplina["conjunto"]))
    return bool(conjunto) and "eletiva" in conjunto["nome"].lower()


def matrizes_servidas():
    caminhos = sorted(glob.glob(os.path.join(DATA, "**", "matriz-*.json"), recursive=True))
    return {str(m["matriz"]): m for m in map(carregar, caminhos)}


def ofertas_servidas():
    return sorted(glob.glob(os.path.join(DATA, "**", "turmas", "*.json"), recursive=True))


def validar(caminho_oferta, matrizes):
    """Devolve (erros, avisos) de uma oferta contra todas as matrizes."""
    erros, avisos = [], []
    nome = os.path.relpath(caminho_oferta, RAIZ).replace("\\", "/")
    oferta = carregar(caminho_oferta)
    disciplinas = oferta["disciplinas"]

    marcas_na_oferta = sum(len(t.get("optativa_matrizes", [])) for d in disciplinas for t in d["turmas"])
    if marcas_na_oferta == 0:
        avisos.append(f"{nome}: oferta sem coluna Optativa, não cruzada (O6)")
        return erros, avisos

    # código -> conjunto de matrizes marcadas, somando todas as turmas
    marcas = {}
    for d in disciplinas:
        por_turma = [frozenset(t.get("optativa_matrizes", [])) for t in d["turmas"]]
        marcas.setdefault(d["codigo"], set()).update(*por_turma)
        if len(set(por_turma)) > 1:
            detalhe = ", ".join(f"{t['codigo']}={sorted(m)}" for t, m in zip(d["turmas"], por_turma))
            avisos.append(f"{nome}: {d['codigo']} com marcas diferentes por turma ({detalhe}) (O7)")

    for chave, matriz in matrizes.items():
        por_codigo = {d["codigo"]: d for d in matriz["disciplinas"]}

        for codigo, marcadas in marcas.items():
            if chave not in marcadas:
                continue
            propria = por_codigo.get(codigo)
            if propria is None:
                erros.append(f"{nome}: {codigo} marcada como optativa da {chave}, mas não está nela (O1)")
            elif propria["conjunto"] is None:
                erros.append(f"{nome}: {codigo} marcada como optativa da {chave}, onde é obrigatória (O2)")

        for codigo in marcas:
            propria = por_codigo.get(codigo)
            if propria is None or propria["conjunto"] is None or eh_eletiva(propria, matriz):
                continue
            if chave in marcas[codigo]:
                continue
            msg = f"{nome}: {codigo} é optativa da {chave} e veio sem a marca (O3)"
            if propria.get("origem") == "curadoria":
                avisos.append(msg.replace("(O3)", "(O3, curadoria, O5)"))
            elif (nome, codigo, chave) in FALTAS_CONHECIDAS:
                avisos.append(msg.replace("(O3)", "(O8)"))
            else:
                erros.append(msg)

    return erros, avisos


def main(argv):
    matrizes = matrizes_servidas()
    ofertas = argv or ofertas_servidas()
    erros, avisos = [], []
    for caminho in ofertas:
        e, a = validar(caminho, matrizes)
        erros += e
        avisos += a
    print(f"matrizes: {', '.join(sorted(matrizes))} | ofertas: {len(ofertas)}")
    print(f"ERROS: {len(erros)}")
    for e in erros:
        print("  !!", e)
    print(f"avisos (anomalias conhecidas da fonte): {len(avisos)}")
    for a in avisos:
        print("  ~", a)
    return 1 if erros else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
