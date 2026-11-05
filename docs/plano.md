# Plano do produto

A versão completa e visual do plano está publicada em
https://claude.ai/artifact/UqiexwdBVDdbWLcXLLEjxe (acesso privado do dono do projeto).
Este arquivo resume as decisões que afetam o código.

## Seções do site

- `/aprenda` (menu: "Como funciona"): como a máquina funciona em cada esfera (país, estado, cidade). Os três poderes, órgãos de controle, caminho de uma lei, orçamento, e por que a transparência do Estado ainda é limitada.
- `/mapa` (menu: "Quem está no poder"): quem ocupa cada cargo, por esfera: federal (Câmara, Senado, Executivo) e estadual (`/mapa/estados/[uf]`: governo, assembleia, eleitos, contexto local e canais), organizado por hierarquia (Casa > partido > pessoa no Congresso).
- `/pessoa/[slug]`: trajetória, remuneração, gastos, atuação, patrimônio, processos e vínculos com fonte oficial.
- `/projetos`: abas Constituição (PEC), Leis (PL, PLP, MP, PDL) e Estruturais e gastos (LOA, PPA, Novo PAC, emendas), com apoiadores e opositores derivados de dados.
- `/metodologia`: fontes, frequência, cálculo de apoio e oposição, canal de correção.

## Decisões tomadas

| Data | Decisão |
|---|---|
| 2026-10-26 | Relações amorosas ficam fora do escopo. Casamento ou união registrada só entra como vínculo familiar quando relevante para conflito de interesse. O banco recusa outros tipos (`vinculo.tipo`). |
| 2026-10-26 | Incluir em `/aprenda` uma página sobre os motivos de a transparência estatal estar prejudicada (`content/aprenda/transparencia-prejudicada.md`). |
| 2026-10-26 | MVP cobre o Congresso Nacional. Estados piloto sugeridos: MG, SP e PE. |
| 2026-10-27 | O mapa tem filtro por partido (vários ao mesmo tempo), além de estado, Casa e busca por nome. |
| 2026-10-27 | O mapa do Congresso deixa de ser um grafo (Cytoscape): com 594 pessoas ficava lento e ilegível. Agora cada Casa tem uma barra de cadeiras por partido e uma lista de partidos que abrem em cartões com foto; com 40 resultados ou menos, tudo já vem aberto. |
| 2026-11-05 | Arquitetura por função × esfera: "Como funciona" explica (texto genérico vale para todos os estados, em `content/aprenda/estados.md`), "Quem está no poder" mostra quem ocupa. A aba Estados saiu do menu; `/estado/*` redireciona para `/mapa/estados/*` (`apps/web/public/_redirects`). A bancada federal do estado é um link para o filtro da Câmara e do Senado. |
| 2026-11-03 | Fase dos estados começa pelo Rio de Janeiro (residência do dono do projeto), depois MG, SP e PE. A Alerj não tem API: a lista de deputados, a Mesa e as manchetes são lidas do site. O portal rj.gov.br recusa conexões do GitHub Actions, então o chefe do governo fica em `content/estados/rj.curado.json`, conferido à mão. |
| 2026-10-27 | Site estático (Next.js `output: export`), gerado a cada coleta. Hospedagem ainda a decidir. |

## Fases

0. Fundação: repositório, esquema, coletores da Câmara e do Senado, verificação das APIs. (feito)
1. MVP (em andamento): site Next.js com Aprenda, perfis de deputados e senadores, projetos federais e mapa do poder federal.
2. TSE, Portal da Transparência, TCU, processos no STF com curadoria, orçamento.
3. Estados piloto.
4. Judiciário no mapa, vínculos familiares com fonte oficial, casos curados, alertas.
5. Score por IA.
