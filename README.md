# Entenda Política Brasil

### 🌐 [entenda-politica-brasil.pages.dev](https://entenda-politica-brasil.pages.dev)

> **Projeto encerrado em novembro de 2026.** O site continua no ar e os dados são atualizados automaticamente uma vez por semana, mas o site não recebe mais novidades. Para acompanhar a política brasileira com dados em dia, use o **[Politicômetro](https://www.politicometro.org/br)** (veja [Passando o bastão](#passando-o-bastão-para-o-politicômetro)).

Site que explica como funciona a máquina política brasileira, mostra quem ocupa cada cargo federal e estadual e acompanha os projetos em tramitação, sempre com link para a fonte oficial.

O plano completo do produto está em [docs/plano.md](docs/plano.md).

## Passando o bastão para o Politicômetro

Em novembro de 2026 encontramos o **[Politicômetro](https://www.politicometro.org/br)**, de Igor Carvalho Rodrigues e Raissa Leme: um site gratuito, sem fins comerciais e neutro (sem ranking, nota ou recomendação de voto) que mostra quem ocupa cada cargo no país inteiro, de vereador a presidente, com a fonte oficial de cada número. Ele já cobre o que este projeto ainda não tinha alcançado: os 27 estados, todos os municípios, os resultados das eleições desde 1994, as propostas de governo e a comparação entre políticos.

Em vez de construir em paralelo a mesma base de dados, este projeto para aqui e indica o Politicômetro como o lugar para continuar. O próprio site já aponta para ele nas notas "Veja também no Politicômetro", em Quem está no poder e em Como funciona.

O que fica deste repositório, e pode ser útil para o Politicômetro ou para quem quiser continuar a ideia:

- **Textos didáticos** em `content/aprenda/`: os três poderes, o caminho de uma lei (PL, PLP, PEC, MPV, PLN), como funciona um estado, uma prefeitura e uma câmara municipal, os 7 motivos da transparência prejudicada e o seu papel como cidadão.
- **"Quem resolve" e canais oficiais** por órgão (cidade, estado ou União) e o gerador de mensagem ao parlamentar.
- **Pauta e calendário político:** o coletor da pauta do Plenário da Câmara e do Senado e o calendário gerado por regras.
- **Resumos de projetos em linguagem simples**, em `content/resumos/projetos.json`.
- **Coletores** em `pipelines/`: emendas individuais ligadas ao parlamentar, Executivo federal por ministério (SIORG e páginas "Quem é quem"), cota parlamentar, votações nominais e dados do TSE.

Obrigado a quem acompanhou. Para continuar de olho em quem está no poder: **[politicometro.org/br](https://www.politicometro.org/br)**.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `db/migrations/` | Esquema do PostgreSQL (pessoas, cargos, mandatos, proposições, votos, fontes) |
| `apps/web/` | Site em Next.js, gerado como páginas estáticas |
| `pipelines/` | Coletores em Python das fontes oficiais (Câmara e Senado por enquanto) |
| `content/aprenda/` | Textos didáticos do site, em Markdown |
| `content/estados/` | Texto curado, canais de contato e dados conferidos à mão de cada estado (`rj.md`, `rj.canais.json`, `rj.curado.json`) |
| `content/resumos/` | Resumos em linguagem simples das proposições, gerados com a API do Claude |
| `.github/workflows/` | CI, geração e publicação do site e ferramentas manuais (coleta, resumos, verificação das APIs); só o Site roda por agendamento (semanal) |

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

Os resumos ficam em `content/resumos/projetos.json`, versionados no git. Cada um só é refeito quando a ementa oficial muda; um resumo errado pode ser corrigido à mão no arquivo. O workflow "Resumos dos projetos" gera os que faltam (10 por padrão) e grava no `main`; ele só roda à mão, em Actions. Ele usa o Claude Code com o token de uma assinatura Claude quando o segredo `CLAUDE_CODE_OAUTH_TOKEN` existe (gerado com `claude setup-token`; gasta o limite de uso do plano); senão, a API com `ANTHROPIC_API_KEY`, cobrada por uso.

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

O site é estático e fica no **Cloudflare Pages** (plano gratuito), em `https://entenda-politica-brasil.pages.dev`. O workflow "Site" coleta os dados, gera a pasta `out/` e publica a cada push no `main` ou quando é disparado à mão em Actions. Também roda sozinho toda segunda-feira (~6h30 em Brasília), só para atualizar os dados. Quando uma API oficial falha, só aquela fonte usa a última coleta boa, que cada publicação guarda compactada em `/reserva/` no próprio site (só o que o site já mostra, sem CPF nem data de nascimento; ver `pipelines/src/epb/reserva.py`). O mesmo workflow reativa o próprio agendamento pela API, para o GitHub não desligá-lo depois de 60 dias sem commits. PRs só geram o site, sem publicar.

Para funcionar, o repositório precisa dos segredos `CLOUDFLARE_API_TOKEN` (token com permissão *Cloudflare Pages: Edit*) e `CLOUDFLARE_ACCOUNT_ID`. Sem eles, o workflow avisa e deixa o site só como artefato.

Limites do plano gratuito: tráfego ilimitado, até 20 mil arquivos por publicação (o workflow confere), 25 MiB por arquivo e 500 publicações por mês. Um domínio próprio (por exemplo `.com.br`, comprado no Registro.br) pode ser ligado depois no painel do Cloudflare.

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
