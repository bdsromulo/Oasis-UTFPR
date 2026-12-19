"""Testes das funções puras do coletor de Turmas Abertas (TASK-80, Task 5).

A casca com o navegador (`main`) não roda aqui. Ela precisa do Playwright e do login
do dono, e é exercitada na Task 6.
"""
import pytest

from coletar_turmas_campus import (
    ErroColeta,
    faltantes,
    gravar_atomico,
    ler_combo_cursos,
    parametros_semestre,
    parece_login,
    pasta_da_rodada,
    url_do_iframe,
)


def test_combo():
    html = ('<select><option value="">Selecione</option>'
            '<option value="236">Bacharelado Em Sistemas De Informação [Semestral]</option>'
            '<option value="213">Bacharelado Em Design [Semestral]</option></select>')
    assert ler_combo_cursos(html) == [
        {"codigo": "236", "nome": "Bacharelado Em Sistemas De Informação [Semestral]"},
        {"codigo": "213", "nome": "Bacharelado Em Design [Semestral]"},
    ]


def test_combo_com_entidade_e_atributo_extra():
    html = '<option selected value="2">Eng. Ind. El&eacute;trica</option>'
    assert ler_combo_cursos(html) == [{"codigo": "2", "nome": "Eng. Ind. Elétrica"}]


def test_iframe():
    html = '<iframe src="mpListaHorario.pcExibirTurmas?p_arquivoNomeVc=' + "a" * 32 + '"></iframe>'
    assert url_do_iframe(html) == (
        "https://sistemas2.utfpr.edu.br/dpls/sistema/aluno01/"
        "mpListaHorario.pcExibirTurmas?p_arquivoNomeVc=" + "a" * 32
    )


def test_iframe_absoluto():
    url = "https://sistemas2.utfpr.edu.br/dpls/sistema/aluno01/mpListaHorario.pcExibirTurmas?p_arquivoNomeVc=" + "b" * 32
    assert url_do_iframe(f"<iframe width='100%' src='{url}'></iframe>") == url


def test_iframe_ausente():
    with pytest.raises(ErroColeta):
        url_do_iframe("<html>erro</html>")


def test_login_detectado():
    assert parece_login("https://sistemas2.utfpr.edu.br/login?x=1", "<html></html>")
    assert parece_login("https://sistemas2.utfpr.edu.br/dpls/x", "<html>Entrar</html>")
    assert not parece_login("https://sistemas2.utfpr.edu.br/dpls/x", "<td>Turmas Abertas <br/>")


def test_parametros_semestre():
    assert parametros_semestre("2026-2") == {"p_turmanonr": "2026", "p_turmperanonr": "2"}
    with pytest.raises(ErroColeta):
        parametros_semestre("2026/2")


def test_rodada_e_faltantes(tmp_path):
    p = pasta_da_rodada(tmp_path, "2026-2", "2026-12-18")
    assert p == tmp_path / "Turmas Abertas HTML" / "2026-2" / "2026-12-18"
    p.mkdir(parents=True)
    (p / "236.html").write_bytes(b"x")
    assert faltantes(p, ["236", "213"]) == ["213"]


def test_gravacao_atomica_nao_deixa_parcial(tmp_path):
    destino = tmp_path / "236.html"
    gravar_atomico(destino, b"conteudo")
    assert destino.read_bytes() == b"conteudo"
    assert [p.name for p in tmp_path.iterdir()] == ["236.html"]
