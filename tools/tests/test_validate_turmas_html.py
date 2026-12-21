"""Testes do validador de cobertura do HTML e da conferência com o PDF (TASK-80, Task 2)."""
import copy
from pathlib import Path

from parse_turmas_html import decodificar, ler_html
from validate_turmas_estrutura import validar_estrutura
from validate_turmas_html import comparar_com_pdf, conferir_cobertura

FIX = Path(__file__).parent / "fixtures" / "turmas_exemplo.html"
BRUTO = FIX.read_bytes()
TEXTO = decodificar(BRUTO)
DADOS = ler_html(BRUTO, "2026-2", "236", "2026-12-18")


def test_fixture_cobre_tudo():
    assert conferir_cobertura(TEXTO, DADOS) == []


def test_turma_perdida_e_erro():
    d = copy.deepcopy(DADOS)
    d["disciplinas"][0]["turmas"].pop()
    assert any("turma" in e for e in conferir_cobertura(TEXTO, d))


def test_cobertura_conta_linha_de_turma_com_outra_classe():
    # A contagem crua não pode depender da mesma classe que o leitor usa.
    texto = TEXTO.replace('<tr><td class="sl">S73', '<tr><td class="sl2">S73', 1)
    assert texto != TEXTO
    d = copy.deepcopy(DADOS)
    d["disciplinas"][0]["turmas"].pop(0)
    assert any("S73" in e for e in conferir_cobertura(texto, d))


def test_disciplina_perdida_e_erro():
    d = copy.deepcopy(DADOS)
    d["disciplinas"].pop()
    assert any("disciplina" in e for e in conferir_cobertura(TEXTO, d))


def test_horario_perdido_e_erro():
    d = copy.deepcopy(DADOS)
    d["disciplinas"][0]["turmas"][0]["horarios"].pop()
    assert any("horário" in e for e in conferir_cobertura(TEXTO, d))


def test_pagina_sem_fim_e_erro():
    assert any("fim" in e for e in conferir_cobertura(TEXTO.replace(">fim<", "><"), DADOS))


def test_estrutura_da_fixture_sem_erro():
    erros, _ = validar_estrutura(DADOS)
    assert erros == []


def _turma_com_duas_salas(professores):
    return {"disciplinas": [{
        "codigo": "ICSX10", "nome": "Lab", "aulas_semanais_presenciais": 1,
        "turmas": [{
            "codigo": "S73",
            "horarios": [
                {"dia": 2, "turno": "T", "aula": 4, "sala": "CB-106", "sede": "Centro"},
                {"dia": 2, "turno": "T", "aula": 4, "sala": "CE-304", "sede": "Centro"},
            ],
            **({"professores": professores} if professores is not None else {}),
        }],
    }]}


def test_duas_salas_no_mesmo_horario_com_dois_professores_e_aviso():
    # ICSX10 S73 e S74 e ELT76F S21 em 2026/2. Cada docente dá aula numa sala.
    erros, avisos = validar_estrutura(_turma_com_duas_salas(["A", "B"]))
    assert erros == []
    assert any("salas" in a for a in avisos)


def test_duas_salas_no_mesmo_horario_sem_lista_de_professores_segue_erro():
    # JSON vindo do PDF ou do Grade na Hora não tem a lista, e a regra antiga vale.
    erros, _ = validar_estrutura(_turma_com_duas_salas(None))
    assert any("locais diferentes" in e for e in erros)


def test_duas_salas_com_um_professor_segue_erro():
    erros, _ = validar_estrutura(_turma_com_duas_salas(["A"]))
    assert any("locais diferentes" in e for e in erros)


def test_pdf_igual_nao_tem_diferenca():
    pdf = copy.deepcopy(DADOS)
    for d in pdf["disciplinas"]:
        for t in d["turmas"]:
            t.pop("professores")
            t["horarios"] = t["horarios"] * 2  # o PDF repete por professor (R2)
    assert comparar_com_pdf(DADOS, pdf) == []


def test_pdf_arredondado_em_duas_casas_nao_e_diferenca():
    # parse_turmas_pdf.py arredonda as aulas do cabeçalho (CSX41 1,7333... vira 1.73).
    pdf = copy.deepcopy(DADOS)
    for d in pdf["disciplinas"]:
        d["aulas_semanais_presenciais"] = round(d["aulas_semanais_presenciais"], 2)
        d["aulas_semanais_assincronas"] = round(d["aulas_semanais_assincronas"], 2)
    assert comparar_com_pdf(DADOS, pdf) == []


def test_pdf_com_vaga_diferente_aparece():
    pdf = copy.deepcopy(DADOS)
    pdf["disciplinas"][0]["turmas"][0]["vagas_total"] += 5
    difs = comparar_com_pdf(DADOS, pdf)
    assert len(difs) == 1 and "vagas_total" in difs[0]


def test_pdf_sem_disciplina_e_sem_turma_aparece():
    pdf = copy.deepcopy(DADOS)
    pdf["disciplinas"].pop(0)
    pdf["disciplinas"][-1]["turmas"].pop()
    difs = comparar_com_pdf(DADOS, pdf)
    assert any("ICSHX0" in d and "só no HTML" in d for d in difs)
    assert any("EST70A N21" in d and "só no HTML" in d for d in difs)


def test_salas_simultaneas_fora_de_curitiba_viram_aviso():
    # EE71 de EE67E, Ponta Grossa: um professor, três laboratórios no mesmo horário (TASK-96).
    erros, avisos = validar_estrutura(_turma_com_duas_salas(["A"]), salas_simultaneas=True)
    assert not any("locais diferentes" in e for e in erros)
    assert any("ao mesmo tempo" in a for a in avisos)
