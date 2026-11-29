import type { Metadata } from "next";
import type { ReactNode } from "react";

import { carregarBase } from "@/lib/dados";
import { carregarDespesas } from "@/lib/despesas";
import { carregarEmendas } from "@/lib/emendas";
import { carregarExecutivo } from "@/lib/executivo";
import { carregarProjetos } from "@/lib/projetos";
import { formatarDataHora } from "@/lib/fontes";
import { carregarTse, FONTES_TSE } from "@/lib/tse";

export const metadata: Metadata = {
  title: "Metodologia",
  description: "De onde vêm os dados do site, como são conferidos e o que fica de fora.",
};

const REPOSITORIO = "https://github.com/diogo-valongo/entenda-politica-brasil";

interface Fonte {
  nome: string;
  url: string;
  orgao: string;
  traz: string;
  coletadoEm: string | null | undefined;
  classe: string;
}

const SECOES: { id: string; titulo: string }[] = [
  { id: "fontes", titulo: "De onde vêm os dados" },
  { id: "caminho", titulo: "Como os dados chegam aqui" },
  { id: "apoio", titulo: "Quem apoiou e quem se opôs" },
  { id: "resumos", titulo: "Resumos em palavras simples" },
  { id: "temas", titulo: "Projetos por assunto" },
  { id: "tse", titulo: "Trajetória no TSE e sanções" },
  { id: "privacidade", titulo: "O que fica de fora" },
  { id: "correcao", titulo: "Correções e direito de resposta" },
];

function Bloco({ n, children }: { n: number; children: ReactNode }) {
  const s = SECOES[n - 1];
  return (
    <section id={s.id} className="bloco numerado">
      <h2>
        <span className="bloco-num">{n}</span>
        <span>{s.titulo}</span>
      </h2>
      <div className="rolagem">{children}</div>
    </section>
  );
}

function Coleta({ em }: { em: string | null | undefined }) {
  return em ? (
    <span className="selo">coletado em {formatarDataHora(em)}</span>
  ) : (
    <span className="selo rascunho">sem coleta nesta versão</span>
  );
}

export default function Metodologia() {
  const { meta } = carregarBase();
  const fontes: Fonte[] = [
    {
      nome: "Dados Abertos da Câmara",
      url: "https://dadosabertos.camara.leg.br/swagger/api.html",
      orgao: "Câmara dos Deputados",
      traz: "Deputados, propostas, votações nominais, pauta do plenário e gastos da cota parlamentar.",
      coletadoEm: meta.camara?.coletado_em,
      classe: "ent-camara",
    },
    {
      nome: "Dados Abertos do Senado",
      url: "https://legis.senado.leg.br/dadosabertos/docs/",
      orgao: "Senado Federal",
      traz: "Senadores, matérias, votações nominais, agenda do plenário e gastos da cota.",
      coletadoEm: meta.senado?.coletado_em,
      classe: "ent-senado",
    },
    {
      nome: "Portal de Dados Abertos do TSE",
      url: FONTES_TSE.candidaturas.url,
      orgao: "Tribunal Superior Eleitoral",
      traz: "Candidaturas desde 1994 e bens declarados em cada eleição.",
      coletadoEm: carregarTse().coletadoEm,
      classe: "ent-judiciario",
    },
    {
      nome: "Portal da Transparência",
      url: FONTES_TSE.sancoes.url,
      orgao: "Controladoria-Geral da União",
      traz: "Emendas parlamentares individuais e sanções (cadastros CEIS e CNEP).",
      coletadoEm: carregarEmendas().coletadoEm,
      classe: "ent-controle",
    },
    {
      nome: "SIORG, Planalto e páginas do gov.br",
      url: "https://www.gov.br/gestao/pt-br/assuntos/estruturas-organizacionais/Sistema-siorg",
      orgao: "Governo Federal",
      traz: "Estrutura dos ministérios e os nomes de quem os comanda, da lista oficial de ministros do Planalto.",
      coletadoEm: carregarExecutivo().coletadoEm,
      classe: "ent-executivo",
    },
  ];
  const votacoesEm = carregarProjetos().coletadoEm;
  const despesasEm = carregarDespesas().coletadoEm;

  return (
    <article className="aprenda metodologia">
      <header className="aprenda-topo">
        <p className="rotulo">Metodologia</p>
        <h1>Como este site trabalha</h1>
        <p className="lede">
          Tudo o que aparece aqui foi publicado por um órgão público. Esta página mostra de onde vem
          cada dado, como ele é conferido e o que deixamos de fora de propósito.
        </p>
        <p className="meta">5 min de leitura</p>
      </header>

      <ul className="compromissos" aria-label="Em resumo">
        <li>
          <strong>Só fontes oficiais</strong>
          <span>Câmara, Senado, TSE, CGU e Governo Federal.</span>
        </li>
        <li>
          <strong>Nada digitado à mão</strong>
          <span>Os dados chegam por programas que leem as fontes toda semana.</span>
        </li>
        <li>
          <strong>Link e data em tudo</strong>
          <span>Cada informação mostra de onde veio e quando foi coletada.</span>
        </li>
        <li>
          <strong>IA só para explicar</strong>
          <span>Ela resume o texto das leis. O texto oficial aparece sempre junto.</span>
        </li>
      </ul>

      <div className="aprenda-corpo">
        <aside className="sumario">
          <nav aria-label="Nesta página">
            <span className="legenda-titulo">Nesta página</span>
            <ol>
              {SECOES.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>{s.titulo}</a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <div className="texto">
          <Bloco n={1}>
            <p>
              Usamos cinco fontes. Clique no nome para ver a documentação oficial de cada uma.
            </p>
            <div className="fontes">
              {fontes.map((f) => (
                <div key={f.nome} className={`fonte ${f.classe}`}>
                  <span className="fonte-orgao">{f.orgao}</span>
                  <a href={f.url} className="fonte-nome">
                    {f.nome}
                  </a>
                  <p>{f.traz}</p>
                  <Coleta em={f.coletadoEm} />
                </div>
              ))}
            </div>
            <p className="discreto">
              Votações: <Coleta em={votacoesEm} /> · Gastos da cota: <Coleta em={despesasEm} />
            </p>
          </Bloco>

          <Bloco n={2}>
            <ol>
              <li>
                <strong>Coleta semanal</strong>
                Um programa consulta as fontes oficiais toda segunda-feira.
              </li>
              <li>
                <strong>Cópia guardada</strong>
                Cada resposta é arquivada com a data e uma impressão digital (hash SHA-256). Se a
                fonte apagar ou mudar algo, sabemos o que estava lá antes.
              </li>
              <li>
                <strong>Conferência automática</strong>
                Testes verificam se o resultado faz sentido: por exemplo, se vieram entre 500 e 520
                deputados e se os 27 estados estão representados.
              </li>
              <li>
                <strong>Publicação</strong>
                Só então o site é gerado de novo. Se algum teste falhar ou uma fonte sair do ar,
                só aquela parte continua com a última coleta boa, e a data acima mostra de quando
                ela é.
              </li>
            </ol>
          </Bloco>

          <Bloco n={3}>
            <p>
              Uma proposta passa por várias votações até ser aprovada. Só uma delas mostra quem é a
              favor ou contra o <em>conteúdo</em>: a votação do texto. Em cada Casa, usamos a
              votação nominal mais recente sobre o texto do projeto, da PEC, da medida provisória ou
              de um substitutivo.
            </p>
            <div className="lados">
              <div className="lado conta">
                <span className="legenda-titulo">O que conta</span>
                <ul>
                  <li>
                    <strong>Sim</strong> vira apoio.
                  </li>
                  <li>
                    <strong>Não</strong> vira oposição.
                  </li>
                </ul>
              </div>
              <div className="lado nao-conta">
                <span className="legenda-titulo">O que não conta</span>
                <ul>
                  <li>Votações de urgência, requerimentos, destaques, emendas avulsas e redação final.</li>
                  <li>Abstenção, obstrução e ausência.</li>
                  <li>Votações simbólicas ou secretas, que não registram o voto de cada um.</li>
                </ul>
              </div>
            </div>
            <p className="nota-site">
              <strong>Para conferir:</strong> a descrição oficial da votação usada aparece sempre ao
              lado do resultado.
            </p>
          </Bloco>

          <Bloco n={4}>
            <p>
              O texto de uma lei é escrito em linguagem jurídica. Para cada proposta, pedimos ao
              Claude, um modelo de inteligência artificial da Anthropic, que explique em palavras do
              dia a dia o que ela faz.
            </p>
            <ol>
              <li>
                <strong>O que ele recebe</strong>
                A ementa oficial e, quando a Câmara publica, o texto integral como foi apresentado.
              </li>
              <li>
                <strong>O que pedimos</strong>
                Explicar sem opinar se a proposta é boa ou ruim e sem acrescentar nada que não esteja
                no texto.
              </li>
              <li>
                <strong>Onde fica guardado</strong>
                O resumo é feito uma vez e fica no{" "}
                <a href={`${REPOSITORIO}/tree/main/content/resumos`}>repositório público</a>, com
                histórico. Se a ementa oficial mudar, o resumo sai do ar até ser refeito.
              </li>
            </ol>
            <p className="nota-site">
              <strong>O texto oficial é o que vale.</strong> Resumos feitos por IA podem errar e
              podem não incluir mudanças feitas durante a tramitação. Por isso a ementa e o link para
              a ficha na Câmara ou no Senado aparecem sempre logo abaixo.
            </p>
          </Bloco>

          <Bloco n={5}>
            <p>
              Cada projeto tem um assunto principal, como saúde, segurança ou impostos, e até dois
              secundários, para aparecer também neles.
            </p>
            <ol>
              <li>
                <strong>A base é a classificação oficial</strong>
                A Câmara marca cada proposição com temas como &quot;Direito Penal e Processual
                Penal&quot;, e o Senado com classificações como &quot;Política Social / Saúde&quot;.
                Regras fixas, no{" "}
                <a href={`${REPOSITORIO}/blob/main/pipelines/src/epb/temas.py`}>repositório público</a>,
                traduzem esses nomes para os temas do site.
              </li>
              <li>
                <strong>O assunto principal</strong>
                Como um projeto costuma ter vários temas oficiais sem dizer qual pesa mais, o Claude
                escolhe o principal junto com o resumo, pelo efeito maior no dia a dia e não pela lei
                que o texto altera.
              </li>
              <li>
                <strong>Correções</strong>
                Quando a escolha parece errada, corrigimos à mão num{" "}
                <a href={`${REPOSITORIO}/blob/main/content/temas/correcoes.json`}>arquivo público</a>,
                que vale sobre as outras duas fontes.
              </li>
            </ol>
            <p className="nota-site">
              <strong>Sem classificação:</strong> projetos que ainda não têm tema oficial nem resumo
              ficam em &quot;Outros&quot; até ganharem um.
            </p>
          </Bloco>

          <Bloco n={6}>
            <p>
              O TSE identifica cada candidato pelo CPF. É esse número que liga o parlamentar à sua
              trajetória eleitoral e às sanções.
            </p>
            <ol>
              <li>
                <strong>Achar o CPF</strong>
                O dos deputados vem da Câmara. O dos senadores, que o Senado não publica, vem da
                candidatura de 2018 ou 2022 com o mesmo nome civil, estado e cargo. Se o nome levar a
                mais de uma pessoa, o perfil fica sem esses dados, em vez de arriscar um erro.
              </li>
              <li>
                <strong>Juntar as candidaturas</strong>
                Reunimos todas as candidaturas desde 1994, para qualquer cargo. Em 1994 e de 2024 em
                diante o TSE não publica o CPF, então a pessoa é achada pelo título de eleitor ou pelo
                nome completo com a data de nascimento.
              </li>
              <li>
                <strong>Procurar sanções</strong>
                O mesmo CPF é procurado nos cadastros de empresas e pessoas punidas da CGU (CEIS e
                CNEP).
              </li>
            </ol>
            <p className="nota-site">
              <strong>Bom saber:</strong> o CPF serve só para cruzar as fontes e não aparece no site.
              Eleições anteriores a 1994 não estão nos arquivos abertos, então &quot;primeira
              candidatura&quot; quer dizer a primeira desde 1994.
            </p>
          </Bloco>

          <Bloco n={7}>
            <p>
              Quem ocupa um cargo público tem a vida pública aberta à fiscalização, mas continua
              tendo direito à privacidade. A Lei Geral de Proteção de Dados não impede a divulgação
              do que diz respeito ao cargo: o STF já decidiu que até a remuneração de servidores pode
              ser publicada com o nome (ARE 652.777, Tema 483).
            </p>
            <div className="lados">
              <div className="lado conta">
                <span className="legenda-titulo">Publicamos</span>
                <ul>
                  <li>Votos, propostas, gastos e emendas.</li>
                  <li>Candidaturas e bens declarados ao TSE.</li>
                  <li>Sanções registradas em cadastros oficiais.</li>
                  <li>Processos, só com revisão humana e com o status exato.</li>
                </ul>
              </div>
              <div className="lado nao-conta">
                <span className="legenda-titulo">Não publicamos</span>
                <ul>
                  <li>Relações amorosas e outros aspectos da vida privada.</li>
                  <li>CPF, cor ou raça, estado civil e outros dados pessoais enviados ao TSE.</li>
                  <li>Acusações sem documento oficial.</li>
                  <li>Opiniões apresentadas como fato.</li>
                </ul>
              </div>
            </div>
          </Bloco>

          <Bloco n={8}>
            <p>
              Achou um dado errado ou desatualizado? Abra um pedido no repositório com o link da
              página e o da fonte oficial correta. Se o erro estiver na própria fonte, avisamos na
              página e informamos o órgão responsável.
            </p>
            <p>
              <a className="botao" href={`${REPOSITORIO}/issues`}>
                Pedir uma correção
              </a>
            </p>
          </Bloco>
        </div>
      </div>
    </article>
  );
}
