"""Testes da publicação de uma rodada de Turmas Abertas (TASK-80, Task 4)."""
import json
import shutil
from pathlib import Path

from parse_turmas_html import main, publicar_rodada

FIX = Path(__file__).parent / "fixtures" / "turmas_exemplo.html"


def montar_rodada(tmp_path, codigos, com_html, data="2026-12-18"):
    r = tmp_path / "2026-2" / data
    r.mkdir(parents=True)
    (r / "cursos.json").write_text(
        json.dumps([{"codigo": c, "nome": f"0{c} - Sist De Informação"} for c in codigos]), encoding="utf-8"
    )
    for c in com_html:
        shutil.copy(FIX, r / f"{c}.html")
    return r


def test_rodada_completa_publica(tmp_path):
    r = montar_rodada(tmp_path, ["236", "235"], ["236", "235"])
    destino = tmp_path / "data"
    assert publicar_rodada(r, "2026-2", destino) == []
    assert sorted(p.name for p in destino.iterdir()) == [
        "235.json", "236.json", "cursos.json", "indice.json", "turmas.json",
    ]
    dados = json.loads((destino / "236.json").read_text(encoding="utf-8"))
    assert dados["coletado_em"] == "2026-12-18" and dados["codigo_curso"] == "236"
    indice = json.loads((destino / "indice.json").read_text(encoding="utf-8"))
    assert indice["disciplinas"][0]["cursos"] == ["235", "236"]
    # Nada de pasta temporária esquecida ao lado do destino.
    assert sorted(p.name for p in tmp_path.iterdir()) == ["2026-2", "data"]


def test_curso_faltando_nao_toca_no_destino(tmp_path):
    r = montar_rodada(tmp_path, ["236", "235"], ["236"])
    destino = tmp_path / "data"
    destino.mkdir()
    (destino / "antigo.json").write_text("{}", encoding="utf-8")
    erros = publicar_rodada(r, "2026-2", destino)
    assert any("235" in e for e in erros)
    assert [p.name for p in destino.iterdir()] == ["antigo.json"]
    assert sorted(p.name for p in tmp_path.iterdir()) == ["2026-2", "data"]


def test_html_recusado_pelo_leitor_bloqueia(tmp_path):
    r = montar_rodada(tmp_path, ["236"], [])
    (r / "236.html").write_bytes(b"<html><body>login</body></html>")
    erros = publicar_rodada(r, "2026-2", tmp_path / "data")
    assert any("236" in e and "título" in e for e in erros)
    assert not (tmp_path / "data").exists()


def test_pagina_cortada_bloqueia_por_cobertura(tmp_path):
    r = montar_rodada(tmp_path, ["236"], [])
    (r / "236.html").write_bytes(FIX.read_bytes().replace(b">fim<", b"><"))
    erros = publicar_rodada(r, "2026-2", tmp_path / "data")
    assert any("fim" in e for e in erros)


def test_pasta_com_data_invalida_bloqueia(tmp_path):
    r = montar_rodada(tmp_path, ["236"], ["236"], data="ontem")
    erros = publicar_rodada(r, "2026-2", tmp_path / "data")
    assert any("data" in e for e in erros)


def test_republicar_remove_curso_que_saiu(tmp_path):
    destino = tmp_path / "data"
    destino.mkdir()
    (destino / "111.json").write_text("{}", encoding="utf-8")
    r = montar_rodada(tmp_path, ["236"], ["236"])
    assert publicar_rodada(r, "2026-2", destino) == []
    assert not (destino / "111.json").exists()


def test_cli_publica_e_resume(tmp_path, capsys):
    r = montar_rodada(tmp_path, ["236"], ["236"])
    destino = tmp_path / "data"
    assert main(["--rodada", str(r), "--semestre", "2026-2", "--destino", str(destino)]) == 0
    saida = capsys.readouterr().out
    assert "236" in saida and "ERROS: 0" in saida


def test_cli_com_erro_sai_com_1(tmp_path, capsys):
    r = montar_rodada(tmp_path, ["236"], [])
    assert main(["--rodada", str(r), "--semestre", "2026-2",
                 "--destino", str(tmp_path / "data")]) == 1
    assert "ERROS: 1" in capsys.readouterr().out


def test_pagina_de_outro_curso_bloqueia(tmp_path):
    # A página gravada em 999.html é da BSI, e o combo do Portal diz que 999 é outro curso.
    r = montar_rodada(tmp_path, ["236", "999"], ["236", "999"])
    (r / "cursos.json").write_text(json.dumps([
        {"codigo": "236", "nome": "0236 - Sist De Informação"},
        {"codigo": "999", "nome": "0999 - Eng Civil"},
    ]), encoding="utf-8")
    erros = publicar_rodada(r, "2026-2", tmp_path / "data")
    assert len(erros) == 1
    assert "999" in erros[0] and "Eng Civil" in erros[0] and "SIST DE INFORMAÇÃO" in erros[0]
    assert not (tmp_path / "data").exists()


def test_curso_sem_nome_bloqueia(tmp_path):
    r = montar_rodada(tmp_path, ["236"], ["236"])
    (r / "cursos.json").write_text(json.dumps([{"codigo": "236"}]), encoding="utf-8")
    erros = publicar_rodada(r, "2026-2", tmp_path / "data")
    assert len(erros) == 1 and "sem nome" in erros[0]


def test_divergencia_entre_cursos_aparece_no_resumo(tmp_path, capsys):
    r = montar_rodada(tmp_path, ["235", "236"], ["235", "236"])
    pagina = r / "236.html"
    pagina.write_bytes(pagina.read_bytes().replace(b"ICSHX0 - Acessibilidade", b"ICSHX0 - Acesso", 1))
    destino = tmp_path / "data"
    assert main(["--rodada", str(r), "--semestre", "2026-2", "--destino", str(destino)]) == 0
    saida = capsys.readouterr().out
    assert "avisos: 1" in saida and "ICSHX0 nome" in saida
