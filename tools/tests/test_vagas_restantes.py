"""Testes da leitura do relatório "Vagas Restantes Após a Matrícula" (Curitiba)."""
from parse_vagas_restantes import LINHA_NOVA, LINHA_TURMA, montar_saida
from validate_vagas_restantes import validar


def turma(codigo, t, cal, vet, ocup, rest, pagina=1):
    return {"codigo": codigo, "nome": "X", "turma": t, "calouros": cal, "veteranos": vet,
            "ocupadas": ocup, "restantes": rest, "pagina": pagina}


def relatorio(linhas, semestre="2024-2", nao_lidas=()):
    # Completa com turmas comuns de veteranos até passar do mínimo da V7.
    extras = [turma(f"ZZZ{n:03d}", "S01", 0, 40, 40, 0) for n in range(600)]
    return {"semestre": semestre, "linhas": list(linhas) + extras, "nao_lidas": list(nao_lidas)}


def test_linha_que_abre_a_disciplina():
    m = LINHA_NOVA.match("ICSB30 Banco De Dados S71 0 46 46 0 2N1 (CA-301) - 2N2 (CA-301)")
    assert m.groups() == ("ICSB30", "Banco De Dados", "S71", "0", "46", "46", "0")


def test_turma_seguinte_mesmo_depois_do_fim_do_nome():
    assert LINHA_TURMA.match("S72 0 44 30 14 3M1 (CA-301)").groups() == ("S72", "0", "44", "30", "14")
    m = LINHA_TURMA.match("Contrabaixo Acústico 1 S02 0 20 8 12 3T2 (CT-016) - 3T3 (CT-016)")
    assert m.groups() == ("S02", "0", "20", "8", "12")


def test_relatorio_depois_da_matricula_passa():
    erros, avisos = validar(relatorio([turma("ICSB30", "S71", 0, 46, 46, 0)]), "2024-2")
    assert erros == [] and avisos == []


def test_semestre_impresso_diferente_e_erro():
    erros, _ = validar(relatorio([], semestre="2023-2"), "2024-2")
    assert any(e.startswith("V1") for e in erros)


def test_copia_da_turma_com_numero_diferente_e_erro():
    linhas = [turma("ICSB30", "S71", 0, 46, 46, 0, 1), turma("ICSB30", "S71", 0, 46, 40, 6, 9)]
    erros, _ = validar(relatorio(linhas), "2024-2")
    assert any(e.startswith("V2 ICSB30 S71") for e in erros)


def test_relatorio_tirado_durante_a_matricula_e_recusado():
    """2026/2 trazia as ocupadas de veteranos zeradas."""
    lido = {"semestre": "2026-2", "nao_lidas": [],
            "linhas": [turma(f"ZZZ{n:03d}", "S01", 0, 40, 0, 40) for n in range(600)]}
    erros, _ = validar(lido, "2026-2")
    assert any(e.startswith("V3") for e in erros)


def test_linha_nao_lida_e_erro():
    erros, _ = validar(relatorio([], nao_lidas=["p. 3: algo S01 0 20 8 12"]), "2024-2")
    assert any(e.startswith("V5") for e in erros)


def test_turma_agrupada_e_aviso_e_vale_o_publicado():
    linhas = [turma("ELEX10", "S71", 44, 0, 22, 0), turma("ELEX10", "S72", 0, 0, 22, 0)]
    erros, avisos = validar(relatorio(linhas), "2024-2")
    assert erros == []
    assert len(avisos) == 2 and all(a.startswith("V6 ELEX10") for a in avisos)
    saida = montar_saida("2024-2", linhas, "x.pdf")
    assert saida["disciplinas"]["ELEX10"] == {"S71": [44, 22, 0], "S72": [0, 22, 0]}


def test_saida_sem_repeticao_entre_departamentos():
    linhas = [turma("ICSB30", "S71", 0, 46, 40, 6), turma("ICSB30", "S71", 0, 46, 40, 6, 30)]
    saida = montar_saida("2024-2", linhas, "x.pdf")
    assert saida == {"semestre": "2024-2", "campus": "curitiba", "fonte": "x.pdf",
                     "disciplinas": {"ICSB30": {"S71": [46, 40, 6]}}}
