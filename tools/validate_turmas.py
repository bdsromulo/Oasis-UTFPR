# -*- coding: utf-8 -*-
"""Suíte de validação do turmas-*.json contra o PDF de origem.

Roda a cada importação de semestre. Qualquer linha não explicada = ERRO (falha alto).
Regras aprendidas na auditoria de 2026/1 (cada uma verificada no texto cru do PDF):
  R1. Cobertura total: todo token de horário/Matriz:/header do PDF deve estar no JSON.
  R2. Horários únicos × N repetições, onde N = nº de professores da turma
      (a fonte imprime o bloco de horários uma vez por professor; ex.: FCH7XG, ICSX10).
  R3. presenciais + assíncronas = nº de horários únicos (aulas EAD têm slot; ex.: GEE74F D-PTO).
  R4. Turmas Especiais (código E*) e casos como CSX41 podem não ter horário impresso.
  R5. "Sem Reserva" PODE vir com lista de prioridades (a fonte contradiz a própria
      documentação; ex.: FCH7SB S02/S06) — aceitar e preservar.
  R6. Enquadramentos válidos: Presencial, EaD.
  R7. A fonte pode imprimir mais horários que as aulas/sem declaradas (ex.: MAT7GA S02,
      5 horários p/ 4 aulas) — vira AVISO, não erro: leitura fiel > expectativa.
  R8. Algumas disciplinas da matriz 978 imprimem aulas presenciais negativas para
      compensar uma carga assíncrona maior (ex.: -1 presencial + 2 assíncronas).
      Os valores são preservados como publicados; a soma continua sendo a quantidade
      semanal esperada de horários.
      Causa, auditada em 18/12/2026 no PDF de 2026/2 contra a matriz 978. A fonte
      subtrai as assíncronas de um total que, nessas disciplinas, já não as incluía.
      As 9 de 2026/2 (ELT74F -4+6, ELT76F -3+5, ELT78B -4+6, ELT77F -2+3, ELT77H,
      ELT7DC, ELT7DE, ELT7DG e ELT7DI com -1+2) fecham com a carga da matriz quando
      a presencial vira a soma publicada (ELT74F fica 2+6 = 8 aulas = 120h), e os
      horários impressos ficam em sala física. O app corrige na leitura, em
      src/domain/motor/aulasOferta.ts. Aqui a soma negativa vira ERRO, porque nem a
      correção explicaria, e cada caso aceito sai como aviso para conferência.
  R9. A oferta 2026/2 de Mecatrônica publica ME79B S01 como Presencial, com quatro
      aulas semanais, mas deixa a coluna Horário vazia. Preservar a turma sem inventar
      slots e registrar a anomalia como aviso.
  R10. Sala "D-PTO" é aula online (regra do dono, 15/12/2026). O horário é fixo, mas
      não há sala física. Vale por horário, e não pela turma: GEE74F S73 tem dois
      horários no CC-205 e dois em D-PTO. O enquadramento não indica isso, porque
      IF69D S11 (2026/2) está toda em D-PTO e vem rotulada Presencial. A fonte não
      imprime asterisco nesses horários e o parser grava sede Centro, que ali não
      significa nada. Preservar a leitura como está. Quem compara sedes ou mostra o
      local usa src/domain/motor/modalidade.ts.
  R11. Sobra na coluna de horário é ERRO, e sala fora do padrão também. No layout
      largo de 2026/2 a última palavra do curso com prioridade começa até x≈366 e o
      horário só começa em x≈389. A fronteira antiga do parser, em 360, mandava essa
      palavra para o horário. "Lic Fisica 9" virava "Lic Fisica", "Lic Letras Inglês"
      virava "Lic Letras" e "Educação Física" virava "Educação". Quando a sala quebrava
      de linha, o "9" entrava nela sem deixar sobra, e em MAT7GA S81 (BSI) CE-208 virou
      CE-9208. Salas vistas até hoje: letras, hífen e três dígitos, com letra final
      opcional (CQ-009B), mais D-PTO e D-PTE. Se um PDF novo acusar esta regra, meça de
      novo as posições no texto cru antes de mexer na fronteira.

Uso: python tools/validate_turmas.py <turmas.pdf> <turmas.json>
"""
import json, re, sys, os, pdfplumber
from material import padrao_ou_sair
from collections import Counter

DEV = os.path.dirname(os.path.abspath(__file__))
PDF = padrao_ou_sair(sys.argv[1] if len(sys.argv) > 1 else None,
    "Material Referência BSI 981", "Turmas Abertas - Portal do Aluno UTFPR.pdf")
JSN = sys.argv[2] if len(sys.argv) > 2 else os.path.join(DEV, "..", "data", "turmas", "2026-1.json")

J = json.load(open(JSN, encoding="utf-8"))
ds = J["disciplinas"]
erros, avisos = [], []
RE_SALA = re.compile(r"^[A-Z]{1,2}-(?:\d{3}[A-Z]?|PT[OE])$")  # R11

# ---- R1: cobertura de tokens ----
with pdfplumber.open(PDF) as pdf:
    raw = " ".join(w["text"] for p in pdf.pages for w in p.extract_words())
# Conta pelo PREFIXO do horário (dia/turno/aula), sem exigir a sala fechada.
#
# A coluna quebra de linha no meio da sala — "3T5(CQ-" numa linha e "105)" duas
# linhas abaixo, com o nome do professor no meio. No fluxo de palavras os dois
# pedaços ficam longe um do outro, então nenhuma regex que exija o parêntese
# fechado acha o horário: era assim que o lado PDF desta checagem herdava o
# mesmo defeito do parser e "confirmava" um JSON com 232 horários a menos.
# O prefixo é inequívoco (dia 2..7, turno M/T/N, aula 1..6) e sobrevive à quebra.
raw_h = len(re.findall(r"(?<![A-Za-z0-9])[2-7][MTN]\d(?![0-9])", raw))
raw_m = len(re.findall(r"Matriz:\d+", raw))
raw_d = len(re.findall(r"\b[A-Z0-9]{4,7} - .*?\(-?[\d,]* Aulas semanais presenciais", raw))
got_h = sum(len(t["horarios"]) for d in ds for t in d["turmas"])
got_m = sum(len(t["optativa_matrizes"]) for d in ds for t in d["turmas"])
if raw_h != got_h: erros.append(f"R1 horários: PDF={raw_h} JSON={got_h}")
if raw_m != got_m: erros.append(f"R1 Matriz: PDF={raw_m} JSON={got_m}")
if raw_d != len(ds): erros.append(f"R1 disciplinas: PDF={raw_d} JSON={len(ds)}")

for d in ds:
    # R8: presencial negativa só é aceita se a soma publicada não for negativa
    if d["aulas_semanais_presenciais"] < 0 or d["aulas_semanais_assincronas"] < 0:
        soma = d["aulas_semanais_presenciais"] + d["aulas_semanais_assincronas"]
        if d["aulas_semanais_assincronas"] < 0 or soma < 0:
            erros.append(f"{d['codigo']}: aulas negativas sem explicação "
                         f"({d['aulas_semanais_presenciais']}+{d['aulas_semanais_assincronas']})")
        else:
            avisos.append(f"{d['codigo']}: presencial negativa na fonte, o app lê {soma} (R8)")
    for t in d["turmas"]:
        tag = f"{d['codigo']} {t['codigo']}"
        # dominio basico
        if t["reserva"] not in ("Sem Reserva", "Aberta", "Fechada"):
            erros.append(f"{tag}: reserva '{t['reserva']}'")
        if t["enquadramento"] not in ("Presencial", "EaD"):
            erros.append(f"{tag}: enquadramento '{t['enquadramento']}'")
        for h in t["horarios"]:
            if not (2 <= h["dia"] <= 7 and h["turno"] in "MTN" and 1 <= h["aula"] <= 6):
                erros.append(f"{tag}: horário fora do domínio {h}")
            if h["sala"] and not RE_SALA.match(h["sala"]):
                erros.append(f"{tag}: sala '{h['sala']}' fora do padrão (R11)")
        if t.get("_hor_lixo"):
            erros.append(f"{tag}: sobra na coluna de horário {t['_hor_lixo']} (R11)")
        # R2/R3: repetição uniforme e total esperado
        c = Counter((h["dia"], h["turno"], h["aula"], h["sala"]) for h in t["horarios"])
        reps = set(c.values())
        if len(reps) > 1:
            avisos.append(f"{tag}: repetição de horários não uniforme {dict(c)} (R8)")
        n_unicos = len(c)
        esperado = d["aulas_semanais_presenciais"] + d["aulas_semanais_assincronas"]
        # aulas fracionárias (ex.: CSX41 "1,73") = registro degenerado da fonte: só aviso
        fracionaria = (d["aulas_semanais_presenciais"] != int(d["aulas_semanais_presenciais"])
                       or d["aulas_semanais_assincronas"] != int(d["aulas_semanais_assincronas"]))
        eh_tcc = "Trabalho De Conclusão" in d["nome"] or "Tcc" in d["nome"] or d["codigo"].startswith("ICSXG")
        sem_horario_na_fonte = d["codigo"] == "ME79B" and t["codigo"] == "S01"
        if t["enquadramento"] == "Presencial" and n_unicos == 0 and sem_horario_na_fonte:
            avisos.append(f"{tag}: presencial sem horários na fonte (R9)")
        elif t["enquadramento"] == "Presencial" and n_unicos == 0 and not t["codigo"].startswith("E") \
           and esperado and not fracionaria and not eh_tcc:
            erros.append(f"{tag}: presencial sem horários (esperado {esperado})")
        elif t["enquadramento"] == "Presencial" and n_unicos == 0 and eh_tcc:
            avisos.append(f"{tag}: TCC presencial sem horários na fonte (R8)")
        elif fracionaria:
            avisos.append(f"{tag}: aulas/sem fracionárias na fonte ({d['aulas_semanais_presenciais']}+{d['aulas_semanais_assincronas']})")
        elif n_unicos and esperado and n_unicos != esperado:
            avisos.append(f"{tag}: {n_unicos} horários únicos vs {esperado} aulas/sem (R7)")
        # prioridades bem formadas
        for p in t["prioridade_cursos"]:
            if not p["curso"].strip():
                erros.append(f"{tag}: prioridade sem curso {p}")

print(f"ERROS: {len(erros)}")
for e in erros: print("  !!", e)
print(f"avisos (anomalias conhecidas da fonte): {len(avisos)}")
for a in avisos: print("  ~", a)
sys.exit(1 if erros else 0)
