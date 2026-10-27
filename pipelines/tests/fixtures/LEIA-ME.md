Fixtures escritas à mão no formato documentado das APIs, com poucos registros
e dados fictícios. Servem para testar paginação e normalização sem rede.
Substituir por amostras reais quando o job `verificar-fontes` rodar.

`senado_votacao.json` e `camara_lote_ano.json` vêm de respostas reais capturadas
em 27/10/2026 pelo workflow "Amostras das APIs" (ramo `amostras-api`), cortadas
para poucos votos. No arquivo da Câmara, os ids das votações foram alinhados
entre os quatro arquivos para formar um caso completo.
