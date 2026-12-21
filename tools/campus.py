# -*- coding: utf-8 -*-
"""Os 13 câmpus da UTFPR, num lugar só.

``id`` é o nome da pasta em ``data/ofertas/`` e o prefixo do id do curso no site.
``unidade`` é o ``p_unidcodnr`` das telas do Portal do Aluno. ``sigla`` é a da lista
pública de cursos em ``data/catalogo/fonte-portal.json``.
"""
from __future__ import annotations

from typing import NamedTuple


class Campus(NamedTuple):
    id: str
    sigla: str
    nome: str
    unidade: str


CAMPI = [
    Campus("apucarana", "AP", "Apucarana", "10"),
    Campus("campo-mourao", "CM", "Campo Mourão", "3"),
    Campus("cornelio-procopio", "CP", "Cornélio Procópio", "2"),
    Campus("curitiba", "CT", "Curitiba", "1"),
    Campus("dois-vizinhos", "DV", "Dois Vizinhos", "7"),
    Campus("francisco-beltrao", "FB", "Francisco Beltrão", "11"),
    Campus("guarapuava", "GP", "Guarapuava", "12"),
    Campus("londrina", "LD", "Londrina", "8"),
    Campus("medianeira", "MD", "Medianeira", "4"),
    Campus("pato-branco", "PB", "Pato Branco", "5"),
    Campus("ponta-grossa", "PG", "Ponta Grossa", "6"),
    Campus("santa-helena", "SH", "Santa Helena", "13"),
    Campus("toledo", "TD", "Toledo", "9"),
]


def campus_por_nome(texto: str) -> Campus:
    """Aceita a sigla, o id da pasta ou o nome. Levanta ``ValueError`` se não achar."""
    alvo = texto.strip().casefold()
    for c in CAMPI:
        if alvo in (c.id, c.sigla.casefold(), c.nome.casefold()):
            return c
    raise ValueError(f"câmpus desconhecido: {texto!r}. Use uma sigla: {', '.join(c.sigla for c in CAMPI)}")


def escolher_campi(pedidos: list[str] | None) -> list[Campus]:
    """Sem pedido, Curitiba. ``todos`` vale os 13. Repetição é ignorada."""
    if not pedidos:
        return [campus_por_nome("curitiba")]
    if any(p.strip().casefold() == "todos" for p in pedidos):
        return list(CAMPI)
    escolhidos: list[Campus] = []
    for p in pedidos:
        c = campus_por_nome(p)
        if c not in escolhidos:
            escolhidos.append(c)
    return escolhidos
