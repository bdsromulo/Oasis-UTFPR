"""Testes do arquivo com as turmas de todos os cursos do câmpus (TASK-78)."""
import json
from pathlib import Path

import pytest

from gerar_indice_campus import gerar_turmas, ler_nomes_dos_cursos, ler_pasta, serializar_turmas

RAIZ = Path(__file__).resolve().parents[2]


def turma(cod, horarios=(), **extra):
    return {
        "codigo": cod, "enquadramento": "Presencial", "vagas_total": 30, "vagas_calouros": 0,
        "reserva": "Fechada", "prioridade_cursos": [{"ordem": 1, "curso": "X"}],
        "horarios": [{"dia": d, "turno": "M", "aula": a, "sala": "CB-1", "sede": "Centro"} for d, a in horarios],
        "professores_raw": "Ana", "professores": ["Ana"], "optativa_matrizes": [], "optativa": False,
        **extra,
    }


def oferta(cod_disc, turmas, nome="Matéria", pres=2):
    return {"disciplinas": [{
        "codigo": cod_disc, "nome": nome, "aulas_semanais_presenciais": pres,
        "aulas_semanais_assincronas": 0, "horas_semestrais_extensionistas": 0, "turmas": turmas,
    }]}


def test_turma_repetida_sai_uma_vez_com_os_dois_cursos():
    dados, avisos = gerar_turmas(
        {"236": oferta("X1", [turma("S73", [(2, 1), (2, 2)])]),
         "235": oferta("X1", [turma("S73", [(2, 1), (2, 2)]), turma("S74", [(3, 1)])])},
        "2026-2", "2026-12-19", {"235": "Eng De Computação", "236": "Sist De Informação"},
    )
    assert avisos == []
    assert dados["semestre"] == "2026-2" and dados["coletado_em"] == "2026-12-19"
    assert dados["cursos"] == {"235": "Eng De Computação", "236": "Sist De Informação"}
    [disc] = dados["disciplinas"]
    assert disc["codigo"] == "X1" and disc["carga_horaria"] == 30
    assert [t["codigo"] for t in disc["turmas"]] == ["S73", "S74"]
    assert disc["turmas"][0]["relacoes"] == ["235", "236"]
    assert disc["turmas"][1]["relacoes"] == ["235"]


def test_turma_guarda_so_o_que_a_tela_usa():
    dados, _ = gerar_turmas({"236": oferta("X1", [turma("S73", [(2, 1)])])}, "2026-2", "", {})
    assert set(dados["disciplinas"][0]["turmas"][0]) == {
        "codigo", "enquadramento", "vagas_total", "horarios", "professores", "relacoes",
    }


def test_horario_diferente_entre_cursos_avisa_e_fica_com_o_menor_curso():
    dados, avisos = gerar_turmas(
        {"10": oferta("X1", [turma("S1", [(4, 1)])]), "9": oferta("X1", [turma("S1", [(2, 1)])])},
        "2026-2", "", {},
    )
    assert dados["disciplinas"][0]["turmas"][0]["horarios"][0]["dia"] == 2
    assert dados["disciplinas"][0]["turmas"][0]["relacoes"] == ["9", "10"]
    assert len(avisos) == 1 and "X1 S1" in avisos[0]


def test_nome_do_curso_sem_o_prefixo_numerico(tmp_path):
    (tmp_path / "cursos.json").write_text(
        json.dumps([{"codigo": "236", "nome": "0236 - Sist De Informação"}]), encoding="utf-8"
    )
    assert ler_nomes_dos_cursos(tmp_path) == {"236": "Sist De Informação"}
    assert ler_nomes_dos_cursos(tmp_path / "nada") == {}


PASTAS = sorted(p.parent for p in (RAIZ / "data" / "ofertas").glob("*/*/indice.json"))


@pytest.mark.parametrize("pasta", PASTAS, ids=lambda p: f"{p.parent.name}/{p.name}")
def test_turmas_json_publicado_esta_em_dia(pasta):
    ofertas = ler_pasta(pasta)
    qualquer = next(iter(ofertas.values()))
    dados, _ = gerar_turmas(
        ofertas, qualquer.get("semestre", pasta.name), qualquer.get("coletado_em", ""),
        ler_nomes_dos_cursos(pasta),
    )
    gravado = pasta / "turmas.json"
    assert gravado.exists(), f"falta {gravado}, rode tools/gerar_indice_campus.py {pasta}"
    assert gravado.read_text(encoding="utf-8") == serializar_turmas(dados)
