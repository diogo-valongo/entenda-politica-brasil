# Entenda Política Brasil

Site que explica como funciona a máquina política brasileira, mostra quem ocupa cada cargo federal e estadual e acompanha os projetos em tramitação, sempre com link para a fonte oficial.

O plano completo do produto está em [docs/plano.md](docs/plano.md).

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `db/migrations/` | Esquema do PostgreSQL (pessoas, cargos, mandatos, proposições, votos, fontes) |
| `apps/web/` | Site em Next.js, gerado como páginas estáticas |
| `pipelines/` | Coletores em Python das fontes oficiais (Câmara e Senado por enquanto) |
| `content/aprenda/` | Textos didáticos do site, em Markdown |
| `content/resumos/` | Resumos em linguagem simples das proposições, gerados com a API do Claude |
| `.github/workflows/` | CI, coleta diária, geração do site e verificação semanal das APIs |

## Rodando os coletores

```bash
cd pipelines
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"

epb coletar camara --saida dados/normalizado   # deputados em exercício
epb coletar senado --saida dados/normalizado   # senadores em exercício
epb coletar-votacoes --saida dados/normalizado  # votações nominais do Plenário desde 2023
epb coletar-despesas --saida dados/normalizado  # cota parlamentar (CEAP) desde 2023
epb coletar-executivo --saida dados/normalizado  # Presidência e ministérios (SIORG)
epb verificar-fontes                           # confere limitações das APIs ao vivo
epb resumir-projetos --maximo 10               # resumos em linguagem simples (ANTHROPIC_API_KEY ou CLAUDE_CODE_OAUTH_TOKEN)
```

Os resumos ficam em `content/resumos/projetos.json`, versionados no git. Cada um só é refeito quando a ementa oficial muda; um resumo errado pode ser corrigido à mão no arquivo. O workflow "Resumos dos projetos" gera os que faltam todo dia (15 por padrão) e grava no `main`. Ele usa o Claude Code com o token de uma assinatura Claude quando o segredo `CLAUDE_CODE_OAUTH_TOKEN` existe (gerado com `claude setup-token`; gasta o limite de uso do plano); senão, a API com `ANTHROPIC_API_KEY`, cobrada por uso.

Para gravar no banco, defina `DATABASE_URL` e rode `epb migrar` antes da primeira coleta.

Cada coleta guarda a resposta original em `dados/bruto/<fonte>/<data>/` com o hash SHA-256, e só é carregada se passar nos testes de sanidade (quantidade esperada de parlamentares, todas as UFs presentes, sem ids repetidos).

## Rodando o site

```bash
cd apps/web
npm install
npm run dev      # http://localhost:3000
npm run build    # gera a pasta out/
```

O site lê `pipelines/dados/normalizado/` (ou a pasta em `EPB_DADOS`). Sem uma coleta, usa os dados fictícios de `apps/web/dados-exemplo/` e mostra um aviso em todas as páginas.

## Testes

```bash
cd pipelines && pytest                              # testes sem banco
EPB_TEST_DATABASE_URL=postgresql://... pytest       # inclui os testes de carga
cd apps/web && npm run typecheck && npm test        # site
```

## Princípios

- Todo dado exibido tem fonte oficial e data de coleta.
- Fatos antes de opinião: avaliações ficam separadas e com metodologia pública.
- Processos judiciais, sanções e vínculos familiares só entram após revisão humana.
- Relações amorosas estão fora do escopo do projeto.
