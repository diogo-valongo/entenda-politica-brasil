# Entenda Política Brasil

Site que explica como funciona a máquina política brasileira, mostra quem ocupa cada cargo federal e estadual e acompanha os projetos em tramitação, sempre com link para a fonte oficial.

O plano completo do produto está em [docs/plano.md](docs/plano.md).

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `db/migrations/` | Esquema do PostgreSQL (pessoas, cargos, mandatos, proposições, votos, fontes) |
| `pipelines/` | Coletores em Python das fontes oficiais (Câmara e Senado por enquanto) |
| `content/aprenda/` | Textos didáticos do site, em Markdown |
| `.github/workflows/` | CI, coleta diária e verificação semanal das APIs |

O site (`apps/web`, em Next.js) entra na Fase 1.

## Rodando os coletores

```bash
cd pipelines
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"

epb coletar camara --saida dados/normalizado   # deputados em exercício
epb coletar senado --saida dados/normalizado   # senadores em exercício
epb verificar-fontes                           # confere limitações das APIs ao vivo
```

Para gravar no banco, defina `DATABASE_URL` e rode `epb migrar` antes da primeira coleta.

Cada coleta guarda a resposta original em `dados/bruto/<fonte>/<data>/` com o hash SHA-256, e só é carregada se passar nos testes de sanidade (quantidade esperada de parlamentares, todas as UFs presentes, sem ids repetidos).

## Testes

```bash
pytest                                              # testes sem banco
EPB_TEST_DATABASE_URL=postgresql://... pytest       # inclui os testes de carga
```

## Princípios

- Todo dado exibido tem fonte oficial e data de coleta.
- Fatos antes de opinião: avaliações ficam separadas e com metodologia pública.
- Processos judiciais, sanções e vínculos familiares só entram após revisão humana.
- Relações amorosas estão fora do escopo do projeto.
