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
| `content/estados/` | Texto curado, canais de contato e dados conferidos à mão de cada estado (`rj.md`, `rj.canais.json`, `rj.curado.json`) |
| `content/resumos/` | Resumos em linguagem simples das proposições, gerados com a API do Claude |
| `.github/workflows/` | CI, coleta diária, geração e publicação do site e verificação semanal das APIs |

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
epb coletar-estado rj --saida dados/normalizado # Alerj (site da Assembleia) e eleições no RJ (TSE)
epb verificar-fontes                           # confere limitações das APIs ao vivo
epb resumir-projetos --maximo 10               # resumos em linguagem simples (ANTHROPIC_API_KEY ou CLAUDE_CODE_OAUTH_TOKEN)
```

Os resumos ficam em `content/resumos/projetos.json`, versionados no git. Cada um só é refeito quando a ementa oficial muda; um resumo errado pode ser corrigido à mão no arquivo. O workflow "Resumos dos projetos" gera os que faltam todo dia (15 por padrão) e grava no `main`. Ele usa o Claude Code com o token de uma assinatura Claude quando o segredo `CLAUDE_CODE_OAUTH_TOKEN` existe (gerado com `claude setup-token`; gasta o limite de uso do plano); senão, a API com `ANTHROPIC_API_KEY`, cobrada por uso.

Para gravar no banco, defina `DATABASE_URL` e rode `epb migrar` antes da primeira coleta.

Cada coleta guarda a resposta original em `dados/bruto/<fonte>/<data>/` com o hash SHA-256, e só é carregada se passar nos testes de sanidade (quantidade esperada de parlamentares, todas as UFs presentes, sem ids repetidos).

## Rodando o site no seu computador

Precisa do [Node.js 22](https://nodejs.org) (e do Python 3.12 só se quiser dados reais).

**1. Só ver o site, com dados de exemplo** (o mais rápido):

```bash
cd apps/web
npm install
npm run dev      # abra http://localhost:3000
```

Sem uma coleta, o site usa os dados fictícios de `apps/web/dados-exemplo/` e mostra o aviso "Dados de exemplo" em todas as páginas. Mudanças no código aparecem na hora no navegador.

**2. Com os dados reais:** rode os coletores primeiro (veja "Rodando os coletores" acima, a partir da pasta `pipelines/`). Eles gravam em `pipelines/dados/normalizado/`, que o site lê sozinho; para usar outra pasta, defina `EPB_DADOS`. Depois, `npm run dev` em `apps/web` como no passo 1.

**3. Ver a versão final, como vai para a internet:**

```bash
cd apps/web
npm run build                         # gera a pasta out/
python3 -m http.server 3000 -d out    # abra http://localhost:3000
```

Abrir `out/index.html` com dois cliques não funciona direito, porque os links do site são absolutos (`/mapa/`, `/aprenda/`); é preciso servir a pasta, como acima. Isso também vale para o artefato "site" baixado do GitHub Actions: descompacte e sirva a pasta do mesmo jeito.

## Hospedagem

O site é estático e fica no **Cloudflare Pages** (plano gratuito), em `https://entenda-politica-brasil.pages.dev`. O workflow "Site" coleta os dados, gera a pasta `out/` e publica todo dia às 6h30 de Brasília e a cada push no `main`. PRs só geram o site, sem publicar.

Para funcionar, o repositório precisa dos segredos `CLOUDFLARE_API_TOKEN` (token com permissão *Cloudflare Pages: Edit*) e `CLOUDFLARE_ACCOUNT_ID`. Sem eles, o workflow avisa e deixa o site só como artefato.

Limites do plano gratuito: tráfego ilimitado, até 20 mil arquivos por publicação (o workflow confere), 25 MiB por arquivo e 500 publicações por mês (usamos umas 2 por dia). Um domínio próprio (por exemplo `.com.br`, comprado no Registro.br) pode ser ligado depois no painel do Cloudflare.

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
