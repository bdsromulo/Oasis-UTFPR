# -*- coding: utf-8 -*-
"""Parser da "Consulta Curso e Matriz Curricular" (Portal do Aluno UTFPR) -> data/matriz-981.json

Fonte: PDF salvo da consulta (paisagem). Extração posicional por coordenadas de
palavras; cada disciplina termina no link "Turmas", usado como delimitador de bloco.

Uso: python tools/parse_matriz.py "caminho/Lista de Matérias Matriz Curricular.pdf" [saida.json] [complemento.json]

O terceiro argumento é opcional e serve para conjuntos que a legenda da matriz
não declara, embora as disciplinas os citem. Acontece na 968: a legenda para em
"1226 Sistemas Iot", mas onze disciplinas apontam para 1227..1233 — subáreas que
só o Histórico Escolar oficial nomeia. O complemento entra como dado à parte,
com a própria procedência registrada, em vez de a fonte principal ser adulterada.
Ele também pode trazer "equivalentes", para a matriz cuja coluna de equivalência
sai cortada no PDF, como a 970.

PDF sem camada de texto (Microsoft Print to PDF) precisa das palavras lidas pelo
contorno das letras. Gere o arquivo com tools/palavras_sem_texto.ts e passe
--palavras=arquivo.json. As bordas da tabela continuam vindo do PDF.
"""
import pdfplumber, re, json, sys, os, unicodedata
from material import padrao_ou_sair

PALAVRAS = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--palavras=")), None)
sys.argv = [a for a in sys.argv if not a.startswith("--palavras=")]

PDF = padrao_ou_sair(sys.argv[1] if len(sys.argv) > 1 else None,
    "Material Referência BSI 981", "Lista de Matérias Matriz Curricular.pdf")
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "matriz-981.json")
COMPLEMENTO = sys.argv[3] if len(sys.argv) > 3 else None

# fronteiras de coluna (x0) medidas no PDF (A4 paisagem, 841.92 x 1191.12)
COLS_PADRAO = [
    ("periodo",   30,  69),
    ("opt",       69, 102.5),
    ("codigo",   102.5, 141),
    ("nome",     141, 242),
    ("modelo",   242, 300),
    ("teoricas", 300, 350),
    ("praticas", 350, 397),
    ("total",    397, 440),
    ("aps",      440, 470),
    ("apcc",     470, 500),
    ("ad",       500, 530),
    ("chext",    530, 565),
    ("chead",    565, 605),
    ("ch",       605, 645),
    ("prereq",   645, 711),
    ("eq_disc",  711, 761),
    ("eq_cht",   761, 784),
    ("eq_grupo", 784, 842),
]
# A matriz 806 saiu do Portal com as MESMAS colunas, porém com larguras próprias.
# O deslocamento global calibrado pelo âncora "Turmas" acerta o miolo numérico e
# erra as duas pontas: o nome da disciplina invade a coluna de código, o "modelo
# de disciplina" invade o nome, e CHEAD e carga horária caem uma casa adiante —
# saíam 162 disciplinas com 0h e nome contaminado. Medido palavra a palavra no
# cabeçalho e numa linha de disciplina do PDF de referência.
COLS_806 = [
    ("periodo",   30,  70),
    ("opt",       70,  92),
    ("codigo",    92, 122),
    ("nome",     122, 215),
    ("modelo",   215, 288),
    ("teoricas", 288, 340),
    ("praticas", 340, 390),
    ("total",    390, 432),
    ("aps",      432, 462),
    ("apcc",     462, 498),
    ("ad",       498, 536),
    ("chext",    536, 576),
    ("chead",    576, 626),
    ("ch",       626, 666),
    ("prereq",   666, 720),
    ("eq_disc",  720, 758),
    ("eq_cht",   758, 778),
    ("eq_grupo", 778, 842),
]

# A matriz 978 desloca só as colunas textuais da esquerda: código em x≈95,
# nome em x≈126 e modelo em x≈234. O miolo numérico e as equivalências mantêm
# as posições do layout padrão. Corrigir tudo com um deslocamento global faria
# as continuações do nome (também em x≈126) caírem dentro da coluna de código e
# seriam remontadas fora de ordem, como acontecia em ELT71A.
COLS_978 = [
    ("periodo",   30,  69),
    ("opt",       69,  94),
    ("codigo",    94, 125),
    ("nome",     125, 225),
    ("modelo",   225, 300),
    ("teoricas", 300, 350),
    ("praticas", 350, 397),
    ("total",    397, 440),
    ("aps",      440, 470),
    ("apcc",     470, 500),
    ("ad",       500, 530),
    ("chext",    530, 565),
    ("chead",    565, 605),
    ("ch",       605, 645),
    ("prereq",   645, 711),
    ("eq_disc",  711, 761),
    ("eq_cht",   761, 784),
    ("eq_grupo", 784, 842),
]

# A matriz 973 usa um gabarito A3 mais largo na coluna Disciplina e desloca
# Código/Turmas para x≈89. As colunas numéricas também terminam em x≈653, fora
# da faixa padrão: sem este perfil o parser descartava a primeira e a última
# carga, produzia 0h e interpretava fragmentos de nomes como códigos.
COLS_973 = [
    ("periodo",   30,  64),
    ("opt",       64,  88),
    ("codigo",    88, 122),
    ("nome",     122, 253),
    ("modelo",   253, 310),
    ("teoricas", 310, 352),
    ("praticas", 352, 400),
    ("total",    400, 447),
    ("aps",      447, 482),
    ("apcc",     482, 518),
    ("ad",       518, 553),
    ("chext",    553, 600),
    ("chead",    600, 642),
    ("ch",       642, 680),
    ("prereq",   680, 730),
    ("eq_disc",  730, 765),
    ("eq_cht",   765, 790),
    ("eq_grupo", 790, 842),
]

# A matriz antiga 823 usa o mesmo papel A3, mas com a tabela deslocada ainda
# mais para a esquerda e uma coluna Disciplina bem mais estreita. A primeira
# carga semanal fica em x≈287 e a carga total em x≈650. Com o perfil padrão, o
# primeiro número era descartado, todos os demais escorregavam uma posição e as
# 87 disciplinas com carga saíam com 0h; partes do nome também caíam em Código.
COLS_823 = [
    ("periodo",   30,  64),
    ("opt",       64,  88),
    ("codigo",    88, 115),
    ("nome",     115, 208),
    ("modelo",   208, 265),
    ("teoricas", 265, 317),
    ("praticas", 317, 369),
    ("total",    369, 425),
    ("aps",      425, 466),
    ("apcc",     466, 506),
    ("ad",       506, 549),
    ("chext",    549, 590),
    ("chead",    590, 645),
    ("ch",       645, 685),
    ("prereq",   685, 733),
    ("eq_disc",  733, 767),
    ("eq_cht",   767, 788),
    ("eq_grupo", 788, 842),
]

# A matriz 976 de Design saiu do Portal em A4 retrato (595 x 841), e não em
# paisagem como as outras. A tabela inteira encolhe para caber na largura, e as
# fronteiras abaixo são as bordas verticais da própria tabela, idênticas nas sete
# páginas. O encolhimento traz um segundo problema, que não é de coluna: as linhas
# de uma célula de várias linhas ficam a ~3,6pt umas das outras, e o código e o
# nome usam fontes de tamanho diferente na mesma linha de base. Com a tolerância
# vertical padrão do pdfplumber (3pt) os caracteres de linhas vizinhas se fundiam
# em palavras como "D Tu IN rm 71 a A s" (DIN71A intercalado com Turmas). Por isso
# o perfil da 976 extrai as palavras com tolerância de 1pt.
COLS_976 = [
    ("periodo",   28,  56.1),
    ("opt",       56.1, 78.3),
    ("codigo",    78.3, 108.3),
    ("nome",     108.3, 164.1),
    ("modelo",   164.1, 214.2),
    ("teoricas", 214.2, 247.3),
    ("praticas", 247.3, 280.4),
    ("total",    280.4, 313.4),
    ("aps",      313.4, 333.6),
    ("apcc",     333.6, 354.8),
    ("ad",       354.8, 375.5),
    ("chext",    375.5, 400.8),
    ("chead",    400.8, 430.8),
    ("ch",       430.8, 456.1),
    ("prereq",   456.1, 494.8),
    ("eq_disc",  494.8, 528.4),
    ("eq_cht",   528.4, 545.5),
    ("eq_grupo", 545.5, 568),
]

# A matriz 970 de Design Gráfico também saiu em A4 retrato, sem camada de texto.
# As fronteiras são as bordas da tabela. A coluna de equivalência sai cortada na
# margem, então não há CHT nem Grupo: o complemento da matriz os traz.
COLS_970 = [
    ("periodo",   28,    61.1),
    ("opt",       61.1,  86.6),
    ("codigo",    86.6,  116.6),
    ("nome",     116.6,  170.7),
    ("modelo",   170.7,  211.9),
    ("teoricas", 211.9,  250.3),
    ("praticas", 250.3,  288.9),
    ("total",    288.9,  327.5),
    ("aps",      327.5,  350.5),
    ("apcc",     350.5,  373.5),
    ("ad",       373.5,  398.1),
    ("chext",    398.1,  425.6),
    ("chead",    425.6,  461.7),
    ("ch",       461.7,  492.2),
    ("prereq",   492.2,  540.0),
    ("eq_disc",  540.0,  575.0),
]

X_TURMAS_970 = 88.1

# Perfil de layout por matriz: âncora de calibração, colunas e a faixa onde vivem
# os números. A calibração fina por deslocamento continua valendo DENTRO do
# perfil: ela resolve o mesmo layout impresso com folga diferente, que é o caso
# da Eng. Comp. em relação à BSI 981.
#
# A faixa numérica é separada das colunas de propósito. Os números não são lidos
# por `col_of`, e sim por posição relativa dentro da faixa, porque o escalonamento
# do PDF joga um dígito para a coluna vizinha. O preço é que a faixa precisa
# começar ANTES da primeira coluna numérica e terminar DEPOIS da última: na 806
# ela começa em 296, e a faixa da 981 descartava esse primeiro valor, escorregando
# todas as leituras uma casa — a carga horária caía em CHEAD e a disciplina saía
# com 0h.
PERFIS = {
    "padrao": (102.9, COLS_PADRAO, (310, 645)),
    "806": (95.0, COLS_806, (288, 666)),
    "823": (88.8, COLS_823, (280, 670)),
    "973": (88.9, COLS_973, (320, 670)),
    # A primeira célula numérica da 978 fica em x≈305. A faixa padrão começava
    # em 310, descartava esse valor e escorregava os nove números uma casa; a
    # carga horária total de todas as 173 disciplinas virava zero.
    "978": (95.1, COLS_978, (300, 645)),
    # A faixa numérica vai da primeira aula teórica (x≈229) à carga total
    # (x≈440) e para antes do pré-requisito, para não ler o CHT da equivalência.
    "976": (79.8, COLS_976, (214, 456)),
    "970": (X_TURMAS_970, COLS_970, (212, 492)),
}

# Tolerância vertical da extração de palavras, por matriz. As demais usam o
# padrão do pdfplumber, com o qual foram validadas. Ver COLS_976.
Y_TOLERANCIA = {"976": 1}

# Matrizes em que cada disciplina é delimitada pelas bordas horizontais da
# célula de Período, e não pelo link "Turmas". Na 976 o nome é centralizado na
# altura da linha da tabela, enquanto código e "Turmas" ficam presos ao alto e ao
# pé da célula. Um nome de três linhas termina abaixo do "Turmas", e um de cinco
# começa acima do código. Fechar o bloco no "Turmas" mandava o fim do nome para a
# disciplina seguinte ("Modelos Digitais Ergonomia" no lugar de "Ergonomia"), e
# abrir no código fazia o inverso ("Projetos Para" saía de DIN7HU e ia para
# DIN7HT). A borda da célula é a fronteira que o próprio documento desenha. A
# régua é a coluna Período porque a de Código tem um traço interno entre o código
# e o "Turmas", que partia o nome ao meio.
REGUA_POR_CELULA = {"976", "970"}

# Palavras de cabeçalho que, na 976, ficam sozinhas numa linha depois da
# extração fina ("Modelo de", "Pré-", "PER"). Comparadas palavra a palavra e
# com a grafia exata, porque o conteúdo das células vem em maiúsculas.
_CABECALHO_RETRATO = ("Modelo", "Pré-", "PER", "Período", "disciplina", "Total", "Aulas")
MARCAS_CABECALHO_EXTRAS = {"976": _CABECALHO_RETRATO, "970": _CABECALHO_RETRATO}

COLS = COLS_PADRAO
FAIXA_NUM = (310, 645)
NUM_COLS = ("teoricas", "praticas", "total", "aps", "apcc", "ad", "chext", "chead", "ch")
RE_COD = re.compile(r"^[A-Z0-9]{4,7}$")

# palavras que só ocorrem nas linhas de cabeçalho/moldura da página
HEADER_MARKS = ("teóricas", "práticas", "requisito(s)", "Equivalentes", "APCC",
                "Consulta", "Câmpus:", "Curso(s):", "Versão", "primir", "(CHEAD)",
                "Curricular", "Grupo",
                # "Matriz: 844 - Matriz 3 De Eng De Computação": o número da
                # matriz cai na faixa x das colunas numéricas e entrava como
                # aula/hora da primeira disciplina da página. O cabeçalho é lido
                # à parte, direto do texto da página 1.
                "Matriz:")

# Deslocamento horizontal do documento em relação às fronteiras medidas acima.
# O PDF da matriz de Eng. Comp. tem o mesmo layout do de BSI, porém deslocado
# ~2pt — o bastante para o código da disciplina cair na coluna [OPT] e o parser
# não achar disciplina nenhuma. Em vez de duplicar COLS por curso, calibramos
# pelo âncora "Turmas", que aparece sob a coluna de código em todos eles.
X_TURMAS_REFERENCIA = 102.9
_offset = 0.0


def escolher_perfil(texto_pagina1: str):
    """Perfil de colunas pela matriz declarada no cabeçalho da página 1."""
    m = re.search(r"Matriz:\s*(\d+)", texto_pagina1)
    numero = m.group(1) if m else ""
    return PERFIS.get(numero, PERFIS["padrao"]), numero


def extrator_de_palavras(opcoes_palavras):
    """Palavras de cada página, da camada de texto ou do arquivo de --palavras."""
    if not PALAVRAS:
        return lambda pagina: pagina.extract_words(**opcoes_palavras)
    with open(PALAVRAS, encoding="utf-8") as f:
        lidas = json.load(f)
    return lambda pagina: lidas[pagina.page_number - 1]


def calibrar(paginas, x_referencia: float, palavras_de) -> float:
    """Mede o deslocamento do documento pela posição do âncora 'Turmas'."""
    xs = [
        w["x0"]
        for pagina in paginas
        for w in palavras_de(pagina)
        if w["text"] == "Turmas"
    ]
    if not xs:
        return 0.0
    # moda arredondada: robusta a uma ocorrência fora de lugar
    from collections import Counter
    modal = Counter(round(x, 1) for x in xs).most_common(1)[0][0]
    return modal - x_referencia


def col_of(x):
    x -= _offset
    for name, a, b in COLS:
        if a <= x < b:
            return name
    return None

def so_equivalencia(ws):
    """A linha tem células apenas nas colunas de equivalência (Disciplina/CHT/Grupo)?"""
    cols = [col_of(w["x0"]) for w in ws]
    return bool(cols) and all(c and c.startswith("eq_") for c in cols)


def group_rows(words, tol=3.5):
    rows = []
    for w in sorted(words, key=lambda w: (w["top"], w["x0"])):
        if rows and abs(rows[-1][0] - w["top"]) <= tol:
            rows[-1][1].append(w)
        else:
            rows.append([w["top"], [w]])
    return [sorted(ws, key=lambda w: w["x0"]) for _, ws in rows]

def faixas_por_regua(page, palavras):
    """Agrupa as palavras pelas bordas horizontais da coluna Período.

    Cada faixa é uma linha da tabela (uma disciplina, ou um cabeçalho). A
    palavra entra na faixa que contém o seu centro vertical. Devolve a lista de
    faixas, cada uma já agrupada em linhas.
    """
    import bisect
    a, b = next((a, b) for nome, a, b in COLS if nome == "periodo")
    a, b = a + _offset, b + _offset
    ys = sorted(
        e["top"] for e in page.edges
        if e["orientation"] == "h" and e["x0"] <= a + 2 and e["x1"] >= b - 2
    )
    reguas = []
    for y in ys:
        if not reguas or y - reguas[-1] > 1.5:
            reguas.append(y)
    faixas = {}
    for w in palavras:
        meio = (w["top"] + w["bottom"]) / 2
        faixas.setdefault(bisect.bisect(reguas, meio), []).append(w)
    return [group_rows(faixas[i]) for i in sorted(faixas)]


def linha_descartavel(ws, marcas_extras=()):
    """Moldura, cabeçalho de página ou data e endereço da impressão."""
    line = " ".join(w["text"] for w in ws)
    if re.match(r"^\d{2}/\d{2}/\d{2}", ws[0]["text"]) or ws[0]["text"].startswith("http"):
        return True
    if any(m in line for m in HEADER_MARKS):
        return True
    return bool(marcas_extras) and any(w["text"] in marcas_extras for w in ws)


def disciplinas_por_regua(page, palavras, blocks, marcas_extras):
    """Modo REGUA_POR_CELULA: acrescenta a `blocks` as disciplinas da página.

    Devolve só as palavras do rodapé (a partir de "CÂMPUS:"), que seguem pelo
    caminho comum. A faixa sem código na coluna Código é cabeçalho e fica de fora.
    """
    linhas = group_rows(palavras)
    corte = next(
        (ws[0]["top"] for ws in linhas if " ".join(w["text"] for w in ws).startswith("CÂMPUS:")),
        None,
    )
    corpo = [w for w in palavras if corte is None or w["top"] < corte - 0.5]
    rodape = [w for w in palavras if corte is not None and w["top"] >= corte - 0.5]
    for faixa in faixas_por_regua(page, corpo):
        bloco = [ws for ws in faixa if not linha_descartavel(ws, marcas_extras)]
        if any(
            col_of(w["x0"]) == "codigo" and (RE_COD.match(w["text"]) or w["text"] == "ENADE")
            for ws in bloco for w in ws
        ):
            blocks.append(bloco)
    return rodape


def parse():
    global _offset, COLS, FAIXA_NUM
    blocks, buf, footer_lines, in_footer = [], [], [], False
    with pdfplumber.open(PDF) as pdf:
        cabecalho_texto = pdf.pages[0].extract_text() or ""
        if PALAVRAS:
            primeira = extrator_de_palavras({})(pdf.pages[0])
            cabecalho_texto = "\n".join(" ".join(w["text"] for w in ws) for ws in group_rows(primeira))
        (x_referencia, COLS, FAIXA_NUM), numero_matriz = escolher_perfil(cabecalho_texto)
        if COLS is not COLS_PADRAO:
            print(f"layout: perfil de colunas próprio da matriz {numero_matriz}", file=sys.stderr)
        opcoes_palavras = {}
        if numero_matriz in Y_TOLERANCIA:
            opcoes_palavras["y_tolerance"] = Y_TOLERANCIA[numero_matriz]
        palavras_de = extrator_de_palavras(opcoes_palavras)
        _offset = calibrar(pdf.pages, x_referencia, palavras_de)
        if abs(_offset) > 0.05:
            print(f"calibração: documento deslocado {_offset:+.1f}pt", file=sys.stderr)
        marcas_extras = MARCAS_CABECALHO_EXTRAS.get(numero_matriz, ())
        por_regua = numero_matriz in REGUA_POR_CELULA
        for page in pdf.pages:
            palavras = palavras_de(page)
            # Depois que o rodapé começou (ele atravessa a página), tudo é rodapé.
            if por_regua and not in_footer:
                palavras = disciplinas_por_regua(page, palavras, blocks, marcas_extras)
            for ws in group_rows(palavras):
                line = " ".join(w["text"] for w in ws)
                if re.match(r"^\d{2}/\d{2}/\d{2}", ws[0]["text"]) or ws[0]["text"].startswith("http"):
                    continue
                if line.startswith("CÂMPUS:"):
                    in_footer = True
                if in_footer:
                    footer_lines.append(line)
                    continue
                if any(m in line for m in HEADER_MARKS):
                    continue
                if por_regua:
                    continue
                # Sobra de equivalência: quando a lista de equivalentes é mais
                # longa que o corpo da disciplina, as últimas linhas caem DEPOIS
                # do "Turmas" que fecha o bloco (e às vezes depois da moldura da
                # página). Elas só têm células nas colunas de equivalência —
                # devolvemos ao bloco anterior em vez de deixá-las abrir o bloco
                # da próxima disciplina, que era o que atribuía QBI7QE/QBI7QT
                # (de QB70C) à CSF30 e MA70Z/MAT7ED (de MA70G) à MA70H na 844.
                if not buf and blocks and so_equivalencia(ws):
                    blocks[-1].append(ws)
                    continue
                buf.append(ws)
                # "Turmas" na coluna código encerra o bloco da disciplina
                if any(w["text"] == "Turmas" and col_of(w["x0"]) == "codigo" for w in ws):
                    blocks.append(buf)
                    buf = []

    disciplinas = []
    for blk in blocks:
        cells = {}   # coluna -> lista de tokens (ordem de leitura)
        eq_lines = []
        for ws in blk:
            eq_line = {}
            for w in ws:
                c = col_of(w["x0"])
                if not c:
                    continue
                if c.startswith("eq_"):
                    eq_line.setdefault(c, []).append(w["text"])
                cells.setdefault(c, []).append(w["text"])
            if eq_line:
                eq_lines.append(eq_line)

        raw_cod_toks = [t for t in cells.get("codigo", []) if t != "Turmas"]
        # No PDF da 973 não há espaço gráfico entre [OPT] e Código: pdfplumber
        # devolve um único token como "[1224]ARQ7DH", ancorado na coluna opt.
        # Separar aqui preserva simultaneamente o conjunto e o código; sem isso
        # todas as 143 optativas/extensionistas desapareciam da matriz.
        for token in cells.get("opt", []):
            combinado = re.fullmatch(r"\[(\d{3,4})\]([A-Z0-9]{4,7})", token)
            if combinado:
                raw_cod_toks.insert(0, combinado.group(2))
                break
        cod_toks = []
        nome_extra = []
        for t in raw_cod_toks:
            if not cod_toks and (RE_COD.match(t) or t.startswith("ENADE")):
                cod_toks.append(t)
            # ENADEC/ENADEI são os únicos códigos que a fonte quebra em duas
            # linhas dentro da própria coluna ("ENADE" + "C"/"I"). Sem juntá-los,
            # as duas linhas viram o mesmo código "ENADE": na 962 uma sobrescrevia
            # a outra, e a 968 nasceria com código duplicado. Qualquer outra sobra
            # na coluna do código é continuação do nome (em 962 caem ali
            # fragmentos como "EM", "DE", "DA"), daí a letra única e maiúscula.
            elif cod_toks == ["ENADE"] and re.fullmatch(r"[A-Z]", t):
                cod_toks.append(t)
            # Na primeira página da 823 não há espaço entre o sufixo I e o nome
            # ENADE da coluna seguinte: pdfplumber entrega "IENADE" ainda
            # ancorado em Código. O I é o sufixo de ingressante; o restante já
            # pertence ao nome e não pode contaminar o código nem a descrição.
            elif cod_toks == ["ENADE"] and re.fullmatch(r"[IC]ENADE", t):
                cod_toks.append(t[0])
            # Nos tecnólogos o código vem como "ENADE I-T" e "ENADE C-T".
            elif cod_toks == ["ENADE"] and re.fullmatch(r"[IC]-T", t):
                cod_toks.append(t[0])
            else:
                nome_extra.append(t)
        if not cod_toks:
            continue
        codigo = "".join(cod_toks)

        # Nome longo terminado em número transborda a coluna por um ponto e o
        # dígito cai em [modelo]: "TRABALHO DE CONCLUSÃO DE CURSO 1" e "... 2"
        # viravam duas disciplinas de nome idêntico, indistinguíveis na tela.
        # Nenhum modelo da fonte começa com dígito, então o dígito solto na
        # frente do modelo é sempre o fim do nome.
        modelo_toks = cells.get("modelo", [])
        sufixo_nome = []
        if modelo_toks and re.fullmatch(r"\d", modelo_toks[0]):
            sufixo_nome = [modelo_toks[0]]
            modelo_toks = modelo_toks[1:]

        nome_parts = nome_extra + cells.get("nome", []) + sufixo_nome
        nome_str = " ".join(nome_parts).title()

        # As colunas numéricas são lidas por faixa horizontal, e não por col_of,
        # porque o escalonamento do PDF varia e joga um dígito para a coluna
        # vizinha. A faixa sozinha, porém, também captura o cabeçalho da página
        # quando ele vem centralizado: na matriz 968 o "Matriz: 968 - Matriz 3"
        # cai no meio da faixa, e o 968 entrava como se fosse aula prática,
        # empurrando a fileira inteira e zerando a carga horária da primeira
        # disciplina de cada página. Por isso a leitura começa na fileira que
        # traz o próprio código da disciplina — antes dela só há moldura.
        linha_codigo = 0
        for i, ws in enumerate(blk):
            if any(w["text"] == cod_toks[0] and col_of(w["x0"]) == "codigo" for w in ws):
                linha_codigo = i
                break
        raw_nums = []
        for ws in blk[linha_codigo:]:
            for w in ws:
                if FAIXA_NUM[0] <= w["x0"] <= FAIXA_NUM[1] and re.match(r"^\d+$", w["text"]):
                    raw_nums.append((w["x0"], int(w["text"])))
        raw_nums.sort()
        nums = {}
        for i, c in enumerate(NUM_COLS):
            nums[c] = raw_nums[i][1] if i < len(raw_nums) else 0
        prereqs = [t for t in cells.get("prereq", [])
                   if RE_COD.match(t) or re.match(r"^Período:\d$", t)]
        equivalentes = []
        for el in eq_lines:
            codes = [t for t in el.get("eq_disc", []) if RE_COD.match(t)]
            chts  = [t for t in el.get("eq_cht", []) if re.match(r"^\d+$", t)]
            grupo = " ".join(el.get("eq_grupo", [])) or None
            for i, c in enumerate(codes):
                equivalentes.append({"codigo": c,
                                     "cht": int(chts[i]) if i < len(chts) else None,
                                     "grupo": grupo})
        opt = None
        m = re.search(r"\[(\d{3,4})\]", " ".join(cells.get("opt", [])))
        if m:
            opt = int(m.group(1))
        # Dois dígitos: os cursos de engenharia vão até o 10º período, e com um
        # dígito só toda disciplina do 10º saía com período nulo — some do
        # Catálogo, do Fluxograma e da projeção do Simulador. A leitura começa na
        # fileira do código pelo mesmo motivo das colunas numéricas.
        per_vals = [
            w["text"]
            for ws in blk[linha_codigo:]
            for w in ws
            if col_of(w["x0"]) == "periodo" and re.fullmatch(r"\d{1,2}", w["text"])
        ]
        disciplinas.append({
            "codigo": codigo,
            "nome": nome_str,
            "periodo": int(per_vals[0]) if per_vals else None,
            "conjunto": opt,   # null = obrigatória do 1º estrato
            "modelo": " ".join(modelo_toks).title(),
            "aulas_semanais": {"teoricas": nums["teoricas"], "praticas": nums["praticas"],
                               "total": nums["total"], "aps": nums["aps"], "apcc": nums["apcc"]},
            "horas": {"ad": nums["ad"], "chext": nums["chext"], "chead": nums["chead"],
                      "total": nums["ch"]},
            "prerequisitos": prereqs,
            "equivalentes": equivalentes,
        })

    # ---- rodapé: totais oficiais + legenda dos conjuntos ----
    foot = "\n".join(footer_lines)
    def fnum(key):
        m = re.search(r"(?<![A-Z])" + key + r":?\s*(\d+)", foot)
        return int(m.group(1)) if m else None
    cargas = {
        "obrigatorias": fnum("CHTOBRIGATORIASMATRIZ"),
        "optativas": fnum("CHTOPTATIVASMATRIZ"),
        "extensao": fnum("CHEXTENSAO"),
        "eletiva": fnum("CHELETIVA"),
        "soma": fnum("SOMACH"),
        "soma_sem_ext": fnum("SOMACHSEMEXT"),
        "chext_disc_obrigatorias": fnum("CHEXT_DISCOBRIGATORIAS"),
        "chext_disc_optativas": fnum("CHEXT_DISCOPTATIVAS"),
        "ch_total_ppc": fnum("CHTOTALPPC"),
    }
    # ---- legenda das optativas: conjuntos e o aninhamento entre eles ----
    #
    # A legenda declara "Período inicial/final" APENAS nos conjuntos de topo;
    # os subconjuntos vêm logo abaixo do respectivo pai, sem período. É essa a
    # única marca de hierarquia na fonte, e ela é o que separa um grupo de
    # escolha de uma subárea dele:
    #   BSI:            1160 Trilhas Em Computação -> 1162..1173
    #   Eng. Eletrônica 1174 Ciclo De Humanidades  -> 1213..1217
    #                   1180 Trilhas De Aprofund.  -> 1181..1186, 1226
    #                   1187 Opções De Circuitos   -> 1188, 1189
    # Sem o vínculo, cada subárea aparecia no app como se fosse uma trilha de
    # topo — em Eng. Eletrônica isso multiplicava por três a lista de trilhas.
    conjuntos = {}
    pai_atual = None
    for m in re.finditer(r"\[(\d{3,4})\]\s*(.+?)\s*-\s*Créditos:.*?(?:Período inicial/final:\s*(\d+)/(\d+).*?)?Carga [Hh]orária:?\s*0*(\d+)(?:-\s*Carga horária semanal:\s*(\d+))?", foot):
        cod, ehTopo = m.group(1), m.group(3) is not None
        conjuntos[cod] = {
            "nome": m.group(2).strip(),
            "pai": None if ehTopo else pai_atual,
            # subconjunto não declara período; herda o do pai (ajuste abaixo)
            "periodo_inicial": int(m.group(3)) if ehTopo else None,
            "periodo_final": int(m.group(4)) if ehTopo else None,
            "ch": int(m.group(5)),
            "ch_semanal": int(m.group(6)) if m.group(6) else None,
        }
        if ehTopo:
            pai_atual = cod

    def periodo_herdado(cod, visitados=()):
        """Período do primeiro ancestral que o declara."""
        c = conjuntos.get(cod)
        if c is None or cod in visitados:
            return None
        if c["periodo_inicial"] is not None:
            return (c["periodo_inicial"], c["periodo_final"])
        return periodo_herdado(c["pai"], visitados + (cod,))

    for cod, c in conjuntos.items():
        if c["periodo_inicial"] is None:
            c["periodo_inicial"], c["periodo_final"] = periodo_herdado(c["pai"]) or (4, 8)

    # Conjunto citado por disciplina que a legenda não declara é anomalia da
    # fonte, não do parser: na 968 as onze disciplinas de Sistemas IoT apontam
    # para 1227..1233, que só o Histórico Escolar nomeia. Denunciar alto — o
    # validador da matriz decide se aceita.
    citados = {str(d["conjunto"]) for d in disciplinas if d["conjunto"] is not None}
    if COMPLEMENTO:
        with open(COMPLEMENTO, encoding="utf-8") as f:
            extra = json.load(f)
        por_codigo = {d["codigo"]: d for d in disciplinas}
        for cod, lista in extra.get("equivalentes", {}).items():
            if cod not in por_codigo:
                print(f"AVISO: complemento traz equivalência de {cod}, ausente da matriz", file=sys.stderr)
                continue
            por_codigo[cod]["equivalentes"] = lista
        for cod, c in extra.get("conjuntos", {}).items():
            if cod in conjuntos:
                print(f"AVISO: complemento redeclara o conjunto {cod} da legenda", file=sys.stderr)
                continue
            conjuntos[cod] = {**c, "fonte": extra["fonte"]}
    orfaos = sorted(citados - set(conjuntos), key=int)
    if orfaos:
        print(
            "AVISO: conjuntos citados por disciplina e ausentes da legenda: "
            + ", ".join(orfaos),
            file=sys.stderr,
        )

    m = re.search(r"Eletiva - Carga horária total:\s*(\d+).*?Período inicial/final:\s*(\d+)/(\d+).*?Pré-Requisito \(Período Inicial\):\s*(\d+)", foot)
    eletiva = ({"ch": int(m.group(1)), "periodo_inicial": int(m.group(2)),
                "periodo_final": int(m.group(3)), "prereq_periodo": int(m.group(4))} if m else None)

    # cabeçalho: "Curso(s): Eng De Computação (212)" / "Matriz: 844 - ..."
    cab = cabecalho_texto
    mm = re.search(r"Matriz:\s*(\d+)", cab)
    mc = re.search(r"Curso\(s\):\s*(.+)", cab)
    mcamp = re.search(r"C[âa]mpus:\s*(.+)", cab)

    return {
        "matriz": int(mm.group(1)) if mm else 981,
        "curso": (mc.group(1).strip().upper() if mc else "BACHARELADO EM SISTEMAS DE INFORMAÇÃO (236)"),
        "campus": (mcamp.group(1).strip() if mcamp else "Curitiba"),
        "fonte": "Consulta Curso e Matriz Curricular - Portal do Aluno UTFPR",
        "cargas": cargas,
        "conjuntos": conjuntos,
        "eletiva": eletiva,
        "disciplinas": disciplinas,
    }

if __name__ == "__main__":
    data = parse()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print(f"disciplinas: {len(data['disciplinas'])} | conjuntos: {len(data['conjuntos'])}")
    print("cargas:", data["cargas"])
    print("salvo em", os.path.abspath(OUT))
