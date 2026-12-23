# -*- coding: utf-8 -*-
"""Valida a matriz 970 de Tecnologia em Design Gráfico (Câmpus Curitiba, curso 217).

A matriz tem 1995h obrigatórias, 45h optativas num conjunto só (1117), 230h de
extensão feita em atividades e nenhuma eletiva. São seis períodos.

Anomalias conhecidas da fonte, auditadas e mantidas como estão:

- A1 Sem camada de texto. O PDF é do "Microsoft Print to PDF", que desenha cada
  letra. As palavras são lidas pelo contorno (tools/palavras_sem_texto.ts) e as
  bordas da tabela vêm do PDF, no perfil COLS_970.
- A2 Equivalências cortadas. A coluna sai pela margem direita. CSM44, DI84D e
  DIN7AG foram lidos inteiros pelo contorno. DIN7GS (de DIN81A) e DIN7AB (de
  DIN84A) têm a última letra fora do recorte e foram inferidos pelo nome igual na
  matriz 976 e pela largura do texto centralizado, que só admite letras da
  largura de S e de B. CHT e Grupo também ficam fora da página. Os cinco códigos
  e as cargas vêm de data/design-grafico/complemento-970.json.
- A3 ENADE sai como "ENADE I-T" e "ENADE C-T" e é gravado ENADEI e ENADEC.
- A4 TCC 2 (DIN86D) tem 30h e nenhuma aula semanal. TCC 1 vem como "Formação
  Profissional", e só o TCC 2 como "Trabalho De Conclusão".

Uso: python tools/validate_matriz_970.py [matriz.json] [turmas.json]
"""
import json
import os
import sys
from collections import Counter

BASE = os.path.dirname(os.path.abspath(__file__))
MATRIZ = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    BASE, "..", "data", "design-grafico", "matriz-970.json"
)
TURMAS = sys.argv[2] if len(sys.argv) > 2 else os.path.join(
    BASE, "..", "data", "ofertas", "curitiba", "2026-2", "217.json"
)

with open(MATRIZ, encoding="utf-8") as arquivo:
    matriz = json.load(arquivo)

disciplinas = matriz["disciplinas"]
conjuntos = matriz["conjuntos"]
por_codigo = {d["codigo"]: d for d in disciplinas}
erros = []

# M1 — identidade e totais declarados no rodapé oficial.
esperado = {
    "obrigatorias": 1995,
    "optativas": 45,
    "extensao": 230,
    "eletiva": 0,
    "soma": 2270,
    "soma_sem_ext": 2040,
    "chext_disc_obrigatorias": 0,
    "chext_disc_optativas": 45,
    "ch_total_ppc": 2270,
}
if matriz.get("matriz") != 970:
    erros.append(f"M1 matriz {matriz.get('matriz')} != 970")
if matriz.get("campus") != "Curitiba":
    erros.append(f"M1 campus inesperado: {matriz.get('campus')}")
if "217" not in matriz.get("curso", ""):
    erros.append(f"M1 curso inesperado: {matriz.get('curso')}")
for campo, valor in esperado.items():
    if matriz["cargas"].get(campo) != valor:
        erros.append(f"M1 carga {campo} = {matriz['cargas'].get(campo)} != {valor}")

# M2 — unicidade, domínios, aulas e soma das obrigatórias.
if len(por_codigo) != len(disciplinas):
    duplicados = [c for c, n in Counter(d["codigo"] for d in disciplinas).items() if n > 1]
    erros.append(f"M2 códigos duplicados: {duplicados}")
if len(disciplinas) != 57:
    erros.append(f"M2 {len(disciplinas)} disciplinas != 57 da fonte")
for d in disciplinas:
    enade = d["codigo"].startswith("ENADE")
    if d["periodo"] not in range(1, 7):
        erros.append(f"M2 {d['codigo']}: período {d['periodo']}")
    if d["horas"]["total"] <= 0 and not enade:
        erros.append(f"M2 {d['codigo']}: CH total {d['horas']['total']}")
    aulas = d["aulas_semanais"]
    if aulas["teoricas"] + aulas["praticas"] != aulas["total"]:
        erros.append(f"M2 {d['codigo']}: aulas teóricas e práticas não somam o total")
    # Na 970 a carga é sempre 15h por aula semanal, fora estágio e TCC 2.
    if aulas["total"] and d["horas"]["total"] != 15 * aulas["total"]:
        erros.append(f"M2 {d['codigo']}: {d['horas']['total']}h para {aulas['total']} aulas")
    for intruso in ("Código", "Disciplina", "Turmas", "Modelo De", "Formação"):
        if intruso in d["nome"]:
            erros.append(f"M2 {d['codigo']}: nome contaminado ({d['nome']})")

obrigatorias = [d for d in disciplinas if d["conjunto"] is None]
soma = sum(d["horas"]["total"] for d in obrigatorias)
if soma != matriz["cargas"]["obrigatorias"]:
    erros.append(f"M2 soma obrigatórias {soma}h != {matriz['cargas']['obrigatorias']}h")

# M3 — pré-requisitos conhecidos e as equivalências da A2.
for d in disciplinas:
    for requisito in d["prerequisitos"]:
        if requisito not in por_codigo:
            erros.append(f"M3 {d['codigo']}: pré-requisito {requisito} ausente")
equivalencias = {
    d["codigo"]: [(e["codigo"], e["cht"]) for e in d["equivalentes"]]
    for d in disciplinas if d["equivalentes"]
}
if equivalencias != {
    "DIN81A": [("DIN7GS", 45)],
    "DIN83A": [("CSM44", 90), ("DI84D", 75), ("DIN7AG", 60)],
    "DIN84A": [("DIN7AB", 60)],
}:
    erros.append(f"M3 equivalências inesperadas: {equivalencias}")

# M4 — o conjunto único de optativas.
if sorted(conjuntos) != ["1117"]:
    erros.append(f"M4 conjuntos inesperados: {sorted(conjuntos)}")
else:
    c = conjuntos["1117"]
    if (c["ch"], c["periodo_inicial"], c["periodo_final"]) != (45, 2, 6):
        erros.append(f"M4 conjunto 1117 inesperado: {c}")
    ofertado = sum(d["horas"]["total"] for d in disciplinas if d["conjunto"] == 1117)
    if ofertado < c["ch"]:
        erros.append(f"M4 optativas somam {ofertado}h < {c['ch']}h")

# M5 — extensão: só uma optativa imprime CHEXT, igual ao rodapé.
extensionistas = sorted(d["codigo"] for d in disciplinas if d["horas"]["chext"] > 0)
if extensionistas != ["FCH7XB"]:
    erros.append(f"M5 extensionistas inesperadas: {extensionistas}")

# M6 — fatos pontuais conferidos no documento oficial.
fatos = [
    ("DIN80A", lambda d: d["modelo"] == "Estágio" and d["horas"]["total"] == 360, "Estágio: 360h"),
    ("DIN85D", lambda d: d["periodo"] == 5 and d["prerequisitos"] == ["DIN84D"], "TCC 1 exige DIN84D"),
    ("DIN86D", lambda d: d["periodo"] == 6 and d["prerequisitos"] == ["DIN85D"], "TCC 2 exige TCC 1"),
    ("DIN82D", lambda d: d["horas"]["total"] == 75, "Geometria Aplicada: 75h"),
    ("DIN8AC", lambda d: d["nome"] == "Tratamento De Imagem", "nome de duas linhas na ordem"),
]
for codigo, teste, descricao in fatos:
    if codigo not in por_codigo:
        erros.append(f"M6 {codigo} ausente ({descricao})")
    elif not teste(por_codigo[codigo]):
        erros.append(f"M6 {codigo} falhou: {descricao}")

# M7 — a oferta vigente bate com a matriz em nome e aulas semanais.
if os.path.exists(TURMAS):
    with open(TURMAS, encoding="utf-8") as arquivo:
        turmas = json.load(arquivo)
    reconhecidas = 0
    for o in turmas["disciplinas"]:
        d = por_codigo.get(o["codigo"])
        if not d:
            continue
        reconhecidas += 1
        if o["nome"].lower() != d["nome"].lower():
            erros.append(f"M7 {o['codigo']}: nome da oferta '{o['nome']}' != '{d['nome']}'")
        total = o["aulas_semanais_presenciais"] + o["aulas_semanais_assincronas"]
        if total != d["aulas_semanais"]["total"]:
            erros.append(f"M7 {o['codigo']}: aulas da oferta {total} != matriz")
    if reconhecidas < len(turmas["disciplinas"]) * 0.5:
        erros.append(f"M7 só {reconhecidas} ofertadas cruzam a matriz 970")
    print(f"[M7] {len(turmas['disciplinas'])} ofertadas | {reconhecidas} na matriz 970")

print(f"\nERROS: {len(erros)}")
for erro in erros:
    print(" -", erro)
sys.exit(1 if erros else 0)
