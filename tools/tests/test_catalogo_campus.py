"""Testes do catálogo de cursos e da coleta por câmpus (TASK-96)."""
import json
import shutil
from pathlib import Path

import pytest

import gerar_catalogo_cursos as catalogo
import publicar_campus
from campus import CAMPI, campus_por_nome, escolher_campi
from coletar_turmas_campus import pasta_da_rodada
from medir_previsao_oferta import precisao_e_cobertura, taxa_por_padrao

FIX = Path(__file__).parent / "fixtures" / "turmas_exemplo.html"


def gravar_oferta(pasta, codigo, turmas):
    pasta.mkdir(parents=True, exist_ok=True)
    (pasta / f"{codigo}.json").write_text(
        json.dumps({"disciplinas": [{"codigo": "X1", "turmas": [{}] * turmas}]}), encoding="utf-8"
    )


def test_treze_campi_sem_repeticao():
    assert len(CAMPI) == 13
    for campo in ("id", "sigla", "nome", "unidade"):
        assert len({getattr(c, campo) for c in CAMPI}) == 13


def test_campus_por_sigla_id_e_nome():
    assert campus_por_nome("pg").id == "ponta-grossa"
    assert campus_por_nome("ponta-grossa") == campus_por_nome("Ponta Grossa")
    with pytest.raises(ValueError):
        campus_por_nome("Curitibanos")


def test_escolher_campi():
    assert [c.sigla for c in escolher_campi(None)] == ["CT"]
    assert [c.sigla for c in escolher_campi(["PG", "ld", "PG"])] == ["PG", "LD"]
    assert len(escolher_campi(["CT", "todos"])) == 13


def test_pasta_da_rodada_por_campus(tmp_path):
    base = tmp_path / "Turmas Abertas HTML"
    assert pasta_da_rodada(tmp_path, "2026-1", "2026-12-20", campus_por_nome("CT")) == base / "2026-1" / "2026-12-20"
    assert pasta_da_rodada(tmp_path, "2026-1", "2026-12-20", campus_por_nome("PG")) == (
        base / "ponta-grossa" / "2026-1" / "2026-12-20"
    )


@pytest.mark.parametrize("cru, esperado", [
    ("Curso Superior De Tecnologia Em Radiologia [Semestral]", "Tecnologia em Radiologia"),
    ("Bacharelado Em Design [Semestral]", "Bacharelado em Design"),
    ("Curso De Engenharia Mecatrônica [Semestral]", "Engenharia Mecatrônica"),
    ("Engenharia Industrial Elétrica - Ênfase Eletrônica  Industrial  E Telecomunicações [Semestral]",
     "Engenharia Industrial Elétrica - Ênfase Eletrônica Industrial e Telecomunicações"),
    ("Licenciatura Em Matemática [Anual]", "Licenciatura em Matemática (anual)"),
])
def test_nome_do_curso(cru, esperado):
    assert catalogo.nome_do_curso(cru) == esperado


def test_campus_coletado_tira_curso_vazio(tmp_path):
    ct = campus_por_nome("CT")
    gravar_oferta(tmp_path / "2026-1", "39", 2)
    gravar_oferta(tmp_path / "2026-1", "218", 0)
    gravar_oferta(tmp_path / "2025-1", "39", 1)
    entrada, vazios = catalogo.montar_campus(
        ct, [["39", "Radiologia"], ["218", "Comunicação"]], catalogo.turmas_por_curso(tmp_path)
    )
    assert entrada["semestres"] == ["2025-1", "2026-1"]
    assert entrada["cursos"] == [{"codigo": "39", "nome": "Radiologia", "semestres": ["2025-1", "2026-1"]}]
    assert vazios == ["CT 218 Comunicação"]


def test_campus_sem_coleta_mantem_os_cursos(tmp_path):
    entrada, vazios = catalogo.montar_campus(
        campus_por_nome("PG"), [["39", "Ciência Da Computação"]], catalogo.turmas_por_curso(tmp_path / "nada")
    )
    assert entrada["semestres"] == [] and vazios == []
    assert entrada["cursos"] == [{"codigo": "39", "nome": "Ciência da Computação", "semestres": []}]


def test_idioma_com_turma_nao_vira_curso(tmp_path):
    gravar_oferta(tmp_path / "2026-1", "34", 3)
    gravar_oferta(tmp_path / "2026-1", "39", 1)
    entrada, vazios = catalogo.montar_campus(
        campus_por_nome("CT"), [["39", "Radiologia"]], catalogo.turmas_por_curso(tmp_path)
    )
    assert [c["codigo"] for c in entrada["cursos"]] == ["39"]
    assert vazios == []


def test_cadastro_repetido_fica_fora_mesmo_estando_no_portal(tmp_path):
    gravar_oferta(tmp_path / "2026-1", "62", 5)
    gravar_oferta(tmp_path / "2026-1", "35", 1)
    entrada, _ = catalogo.montar_campus(
        campus_por_nome("CM"), [["62", "IA Aplicada"], ["35", "Ciência Da Computação"]], catalogo.turmas_por_curso(tmp_path)
    )
    assert [c["codigo"] for c in entrada["cursos"]] == ["35"]


def test_todo_curso_esta_na_lista_do_portal():
    """O técnico de Campo Mourão é de nível médio e tem página própria no site da UTFPR."""
    fonte = json.loads(catalogo.FONTE.read_text(encoding="utf-8"))
    campi = json.loads(catalogo.SAIDA.read_text(encoding="utf-8"))["campi"]
    fora = {
        (c.id, x["codigo"])
        for c, entrada in zip(CAMPI, campi)
        for x in entrada["cursos"]
        if x["codigo"] not in {codigo for codigo, _ in fonte[c.sigla]}
    }
    assert fora == {("campo-mourao", "59")}


def test_polos_da_licenciatura_em_computacao_por_extenso():
    pg = next(c for c in json.loads(catalogo.SAIDA.read_text(encoding="utf-8"))["campi"] if c["id"] == "ponta-grossa")
    nomes = [x["nome"] for x in pg["cursos"] if x["nome"].startswith("Licenciatura em Computação")]
    assert len(nomes) == 12
    assert all("(EaD, polo " in n for n in nomes)


def test_curso_coletado_sem_nome_para(tmp_path):
    gravar_oferta(tmp_path / "2026-1", "999", 1)
    with pytest.raises(catalogo.ErroCatalogo, match="999"):
        catalogo.montar_campus(campus_por_nome("CT"), [], catalogo.turmas_por_curso(tmp_path))


def test_catalogo_do_repositorio_em_dia(capsys):
    assert catalogo.main(["--conferir"]) == 0


def test_publicar_campus_usa_a_rodada_mais_nova(tmp_path, monkeypatch, capsys):
    acervo, repo = tmp_path / "acervo", tmp_path / "repo"
    base = acervo / "Turmas Abertas HTML" / "ponta-grossa" / "2026-2"
    for data in ("2026-12-01", "2026-12-20"):
        (base / data).mkdir(parents=True)
    nova = base / "2026-12-20"
    (nova / "cursos.json").write_text(
        json.dumps([{"codigo": "236", "nome": "0236 - Sist De Informação"}]), encoding="utf-8"
    )
    shutil.copy(FIX, nova / "236.html")
    monkeypatch.setenv("OASIS_MATERIAL", str(acervo))
    monkeypatch.setattr(publicar_campus, "RAIZ", repo)
    chamado = []
    monkeypatch.setattr(publicar_campus.gerar_catalogo_cursos, "main", lambda argv: chamado.append(argv) or 0)

    assert publicar_campus.main(["--campus", "PG", "--campus", "LD"]) == 0
    destino = repo / "data" / "ofertas" / "ponta-grossa" / "2026-2"
    assert json.loads((destino / "236.json").read_text(encoding="utf-8"))["coletado_em"] == "2026-12-20"
    saida = capsys.readouterr().out
    assert "Londrina: nenhuma rodada" in saida
    assert chamado == [[]]


def test_publicar_campus_com_erro_sai_com_1(tmp_path, monkeypatch):
    nova = tmp_path / "Turmas Abertas HTML" / "toledo" / "2026-2" / "2026-12-20"
    nova.mkdir(parents=True)
    (nova / "cursos.json").write_text(json.dumps([{"codigo": "9", "nome": "Eng Civil"}]), encoding="utf-8")
    monkeypatch.setenv("OASIS_MATERIAL", str(tmp_path))
    monkeypatch.setattr(publicar_campus, "RAIZ", tmp_path / "repo")
    monkeypatch.setattr(publicar_campus.gerar_catalogo_cursos, "main", lambda argv: 0)
    assert publicar_campus.main(["--campus", "TD"]) == 1
    assert not (tmp_path / "repo" / "data" / "ofertas" / "toledo" / "2026-2").exists()


def test_taxas_da_previsao():
    a, b, alvo = {("1", "X"), ("1", "Y")}, {("1", "X"), ("1", "Z")}, {("1", "X"), ("1", "Z")}
    taxas = taxa_por_padrao([a, b], alvo)
    assert taxas[(True, True)] == (1, 1.0)
    assert taxas[(True, False)] == (1, 0.0)
    assert precisao_e_cobertura(a, alvo) == (0.5, 0.5)
