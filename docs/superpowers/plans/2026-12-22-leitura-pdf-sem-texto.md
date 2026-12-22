# Plano da leitura de PDF sem texto (TASK-107)

Desenho em `docs/superpowers/specs/2026-12-22-leitura-pdf-sem-texto-design.md`. Execução na mesma
sessão, na branch `task-107-ocr-historico`. Cada etapa fecha com teste e medição.

1. **Tabela de formas.** `tools/gerar_formas_letras.py` lê as fontes do Windows e grava
   `data/formas-letras.json`. `fonttools` entra no `requirements.txt`.
2. **Leitor de contorno.** `src/domain/historico/contornos.ts`, puro, recebe as operações do
   `pdf.js` e devolve trechos posicionados. `agruparEmLinhas` sai de `extrair-linhas.ts` para ser
   usado pelos três caminhos. Testes com desenhos sintéticos.
3. **Medição com PDFs reais.** Mesma página impressa com texto e pelo Microsoft Print to PDF, em
   vários papéis, escalas e navegadores. Os arquivos ficam fora do repositório.
4. **OCR de imagem.** `src/domain/historico/ocr/`, com preparo da imagem, detecção da grade,
   leitura por célula e reparo dos números. Bancada em `scripts/bancada-ocr.ts`.
5. **Cascata.** `src/domain/historico/leitura.ts` decide o caminho e `conferencia.ts` aponta o que
   não fecha.
6. **Interface.** Aviso com concordância, progresso, conferência e passo a passo. Vale no check-in
   e em Configurações. CSP e arquivos do motor no build.
7. **Fechamento.** Suítes, build, telas no navegador nos dois temas e no celular, `Tasks.md`,
   política de privacidade sem mudança (nada novo sai do navegador), merge na `main` do sandbox.
