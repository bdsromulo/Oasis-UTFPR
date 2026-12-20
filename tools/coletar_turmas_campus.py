# -*- coding: utf-8 -*-
"""Coletor das Turmas Abertas de todos os cursos de um ou mais câmpus (TASK-80 e TASK-96).

Uso, só na máquina do dono e com o login dele:
    python tools/coletar_turmas_campus.py --semestre 2026-2 [--semestre 2026-1] [--pausa 1.5]
    python tools/coletar_turmas_campus.py --campus todos --semestre 2026-1 --semestre 2026-2
Sem ``--campus`` coleta Curitiba. A opção aceita sigla ou nome, e pode repetir.

O script abre um Chromium visível, num contexto sem persistência, na tela de Turmas
Abertas do Portal do Aluno. O dono faz o login à mão. O script nunca toca no formulário
de login e espera, sem prazo fixo, até a tela abrir fora de ``/login``. Depois usa o
próprio contexto do navegador (``context.request``) para as chamadas da tela, então o
cookie nunca sai dele.

1. ``POST aluno01/mpListaHorario.pcComboCurso`` com o ``p_unidcodnr`` do câmpus dá a lista de
   cursos do câmpus, gravada em ``cursos.json`` na pasta da rodada.
2. Para cada curso que ainda não tem arquivo na rodada, ``POST
   aluno01/mpListaHorario.pcMostrarHTML`` gera a página no servidor e responde com um
   iframe, e o ``src`` desse iframe (``pcExibirTurmas``) traz o HTML das turmas. Os
   bytes vão para ``<código>.html``.

Detalhes das chamadas em ``docs/pesquisa/portal-do-aluno-endpoints.md`` §3, na branch
``pesquisa/portal-do-aluno``.

Regras (desenho da TASK-80, §4):
  - nada de cookie, senha, nome ou RA em disco ou em log;
  - uma chamada por vez, com pausa entre todas elas (mínimo de 1 segundo);
  - resposta que não é 200 ou que parece a página de login para a coleta e diz em que
    curso parou, sem gravar o arquivo. CAPTCHA ou dois fatores também param, porque o
    login é sempre do dono;
  - cada arquivo é gravado por inteiro ou não é gravado (``gravar_atomico``), então
    rodar de novo no mesmo dia retoma a rodada e pula só o que está completo.

Saída de Curitiba em ``<OASIS_MATERIAL>/Turmas Abertas HTML/<semestre>/<AAAA-MM-DD>/``, e
dos outros câmpus em ``.../Turmas Abertas HTML/<câmpus>/<semestre>/<AAAA-MM-DD>/``, fora do
repositório. Depois da coleta, publicar com ``publicar_campus.py``, ou uma rodada só com
``parse_turmas_html.py --rodada``.

O Playwright não está em ``requirements.txt`` e só é instalado com aval do dono:
    python -m pip install playwright
    python -m playwright install chromium
Por isso ele é importado só dentro de ``main``, e as funções puras são testadas sem ele.
"""
from __future__ import annotations

import argparse
import html as html_mod
import json
import os
import re
import sys
import time
from datetime import date
from pathlib import Path
from urllib.parse import urljoin

import material
from campus import Campus, escolher_campi
from parse_turmas_html import ErroLeitura, decodificar

BASE = "https://sistemas2.utfpr.edu.br/dpls/sistema/"
BASE_ALUNO = urljoin(BASE, "aluno01/")
URL_TELA = urljoin(BASE_ALUNO, "mplistahorario.inicioAluno")
URL_COMBO = urljoin(BASE_ALUNO, "mpListaHorario.pcComboCurso")
URL_MOSTRAR = urljoin(BASE_ALUNO, "mpListaHorario.pcMostrarHTML")
PAUSA_MINIMA = 1.0

RE_OPCAO = re.compile(r"<option\b[^>]*\bvalue\s*=\s*[\"']?([^\"'\s>]*)[\"']?[^>]*>(.*?)</option>",
                      re.I | re.S)
RE_IFRAME = re.compile(r"<iframe\b[^>]*\bsrc\s*=\s*[\"']([^\"']*pcExibirTurmas[^\"']*)[\"']",
                       re.I)


class ErroColeta(Exception):
    """A coleta não pode seguir. A mensagem diz por quê."""


# ---------------------------------------------------------------------------
# Funções puras (testadas)
# ---------------------------------------------------------------------------

def ler_combo_cursos(html: str) -> list[dict]:
    """Cursos do combo do Portal, sem a opção de valor vazio."""
    cursos = []
    for valor, nome in RE_OPCAO.findall(html):
        valor = valor.strip()
        if not valor:
            continue
        nome = re.sub(r"\s+", " ", html_mod.unescape(re.sub(r"<[^>]+>", "", nome))).strip()
        cursos.append({"codigo": valor, "nome": nome})
    return cursos


def url_do_iframe(html: str) -> str:
    """URL absoluta do iframe que aponta para ``pcExibirTurmas``."""
    m = RE_IFRAME.search(html)
    if not m:
        raise ErroColeta("a resposta de pcMostrarHTML não trouxe o iframe de pcExibirTurmas")
    return urljoin(BASE_ALUNO, html_mod.unescape(m.group(1)))


def parece_login(url: str, html: str) -> bool:
    """A sessão caiu: a URL final é de login ou a página não é a de Turmas Abertas."""
    return "/login" in url.lower() or "Turmas Abertas" not in html


def parametros_semestre(semestre: str) -> dict[str, str]:
    """'2026-2' vira os parâmetros de ano e período das chamadas da tela."""
    m = re.fullmatch(r"(\d{4})-([12])", semestre)
    if not m:
        raise ErroColeta(f"semestre fora do formato AAAA-S: {semestre!r}")
    return {"p_turmanonr": m.group(1), "p_turmperanonr": m.group(2)}


def pasta_do_campus(raiz: Path, campus: Campus | None = None) -> Path:
    """Curitiba foi coletada antes dos outros câmpus e continua sem subpasta própria."""
    base = Path(raiz) / "Turmas Abertas HTML"
    return base if campus is None or campus.id == "curitiba" else base / campus.id


def pasta_da_rodada(raiz: Path, semestre: str, data: str, campus: Campus | None = None) -> Path:
    return pasta_do_campus(raiz, campus) / semestre / data


def faltantes(pasta: Path, codigos: list[str]) -> list[str]:
    """Códigos sem ``<código>.html`` completo na pasta da rodada."""
    return [c for c in codigos if not (Path(pasta) / f"{c}.html").exists()]


def gravar_atomico(destino: Path, conteudo: bytes) -> None:
    """Grava num arquivo à parte e só então troca, para nunca deixar arquivo pela metade."""
    destino = Path(destino)
    parcial = destino.with_name(destino.name + ".parcial")
    parcial.write_bytes(conteudo)
    os.replace(parcial, destino)


# ---------------------------------------------------------------------------
# Casca com o navegador (Task 6, com o dono)
# ---------------------------------------------------------------------------

def _esperar_login(page) -> None:
    print("Faça o login no Portal na janela do navegador. O script espera a tela de Turmas Abertas.")
    avisado = False
    while True:
        url = page.url.lower()
        if "/login" not in url and "mplistahorario" in url:
            page.wait_for_load_state("load")
            return
        if not avisado and "/login" not in url and url.startswith("http"):
            print("  esperando a tela de Turmas Abertas abrir...")
            avisado = True
        page.wait_for_timeout(1000)


def _post(context, url: str, form: dict, pausa: float):
    time.sleep(pausa)
    return context.request.post(url, form=form)


def _get(context, url: str, pausa: float):
    time.sleep(pausa)
    return context.request.get(url)


def _coletar(context, raiz: Path, campus: Campus, semestres: list[str], pausa: float) -> None:
    resp = _post(context, URL_COMBO, {"p_unidcodnr": campus.unidade}, pausa)
    if resp.status != 200:
        raise ErroColeta(f"pcComboCurso respondeu {resp.status} em {campus.nome}")
    cursos = ler_combo_cursos(decodificar(resp.body()))
    if not cursos:
        raise ErroColeta(f"pcComboCurso não trouxe nenhum curso de {campus.nome} (sessão caída?)")
    print(f"{campus.nome}: {len(cursos)} cursos")

    hoje = date.today().isoformat()
    for semestre in semestres:
        params = parametros_semestre(semestre)
        pasta = pasta_da_rodada(raiz, semestre, hoje, campus)
        pasta.mkdir(parents=True, exist_ok=True)
        gravar_atomico(
            pasta / "cursos.json",
            (json.dumps(cursos, ensure_ascii=False, indent=1) + "\n").encode("utf-8"),
        )
        pendentes = faltantes(pasta, [c["codigo"] for c in cursos])
        print(f"{semestre}: rodada {pasta}, {len(pendentes)} de {len(cursos)} cursos a coletar")
        nomes = {c["codigo"]: c["nome"] for c in cursos}
        for i, codigo in enumerate(pendentes, start=1):
            onde = f"curso {codigo} ({nomes[codigo]}), semestre {semestre}"
            resp = _post(context, URL_MOSTRAR, {
                **params, "p_curscodnr": codigo, "p_unidcodnr": campus.unidade,
            }, pausa)
            if resp.status != 200:
                raise ErroColeta(f"pcMostrarHTML respondeu {resp.status} no {onde}")
            if "/login" in resp.url.lower():
                raise ErroColeta(f"a sessão caiu no {onde}")
            url = url_do_iframe(decodificar(resp.body()))
            resp = _get(context, url, pausa)
            if resp.status != 200:
                raise ErroColeta(f"pcExibirTurmas respondeu {resp.status} no {onde}")
            bruto = resp.body()
            if parece_login(resp.url, decodificar(bruto)):
                raise ErroColeta(f"a página não é a de Turmas Abertas no {onde} (sessão caída?)")
            gravar_atomico(pasta / f"{codigo}.html", bruto)
            print(f"  [{i}/{len(pendentes)}] {codigo} ok")
        restantes = faltantes(pasta, [c["codigo"] for c in cursos])
        print(f"{semestre}: {'rodada completa' if not restantes else f'faltam {restantes}'}")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Coleta as Turmas Abertas pelo navegador logado.")
    ap.add_argument("--semestre", action="append", required=True, help="ex.: 2026-2 (pode repetir)")
    ap.add_argument("--campus", action="append",
                    help="sigla, nome ou 'todos' (pode repetir). Sem ele, Curitiba")
    ap.add_argument("--pausa", type=float, default=1.5, help="segundos entre chamadas (mínimo 1)")
    args = ap.parse_args(argv)

    try:
        for s in args.semestre:
            parametros_semestre(s)  # recusa formato errado antes de abrir o navegador
        campi = escolher_campi(args.campus)
    except (ErroColeta, ValueError) as e:
        sys.exit(str(e))
    pausa = max(PAUSA_MINIMA, args.pausa)

    raiz = material.raiz()
    if raiz is None:
        sys.exit("Defina OASIS_MATERIAL com a raiz do acervo (a pasta que contém os "
                 "'Material Referência …/'). Os HTML coletados ficam lá, fora do repositório.")

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.exit("O Playwright não está instalado. Ele só entra com aval do dono:\n"
                 "    python -m pip install playwright\n"
                 "    python -m playwright install chromium")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)
        context = browser.new_context()  # sem persistência: a sessão some ao fechar
        try:
            page = context.new_page()
            page.goto(URL_TELA)
            _esperar_login(page)
            for campus in campi:
                _coletar(context, Path(raiz), campus, args.semestre, pausa)
            return 0
        except (ErroColeta, ErroLeitura) as e:
            print(f"COLETA PAROU: {e}")
            print("Rodar de novo hoje retoma a rodada e pula os cursos já gravados.")
            return 1
        finally:
            context.close()
            browser.close()


if __name__ == "__main__":
    raise SystemExit(main())
