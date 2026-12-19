"""Põe `tools/` no caminho de importação dos testes Python.

Os scripts de `tools/` são módulos soltos, sem pacote. Rodar a partir da raiz:
    python -m pytest tools/tests -q
"""
import sys
from pathlib import Path

PASTA_TOOLS = Path(__file__).resolve().parent.parent
if str(PASTA_TOOLS) not in sys.path:
    sys.path.insert(0, str(PASTA_TOOLS))
