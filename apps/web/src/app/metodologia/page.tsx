import type { Metadata } from "next";

import { carregarBase } from "@/lib/dados";
import { formatarDataHora } from "@/lib/fontes";
import { FONTES_TSE } from "@/lib/tse";
import type { Casa } from "@/lib/tipos";

export const metadata: Metadata = { title: "Metodologia" };

const FONTES: { casa: Casa; nome: string; doc: string }[] = [
  {
    casa: "camara",
    nome: "API de Dados Abertos da Câmara dos Deputados",
    doc: "https://dadosabertos.camara.leg.br/swagger/api.html",
  },
  {
    casa: "senado",
    nome: "Dados Abertos do Senado Federal",
    doc: "https://legis.senado.leg.br/dadosabertos/docs/",
  },
];

const ARQUIVOS_CAMARA = "https://dadosabertos.camara.leg.br/swagger/api.html#staticfile";

export default function Metodologia() {
  const { meta } = carregarBase();
  return (
    <div className="texto">
      <p className="rotulo">Metodologia</p>
      <h1>De onde vêm os dados</h1>
      <p className="lede">
        O site só publica o que um órgão público registrou, com o link para a fonte e a data da
        coleta. Nenhum dado é digitado à mão.
      </p>

      <h2>Fontes em uso</h2>
      <ul>
        {FONTES.map((f) => (
          <li key={f.casa}>
            <a href={f.doc}>{f.nome}</a>
            {meta[f.casa]?.coletado_em
              ? `: coletado em ${formatarDataHora(meta[f.casa]!.coletado_em!)}.`
              : ": ainda sem coleta nesta versão do site."}
          </li>
        ))}
        <li>
          Votações: <a href={ARQUIVOS_CAMARA}>arquivos anuais de votações da Câmara</a> e o serviço
          de votações nominais do Senado.
        </li>
        <li>
          Candidaturas e bens declarados:{" "}
          <a href={FONTES_TSE.candidaturas.url}>Portal de Dados Abertos do TSE</a>. Sanções:{" "}
          <a href={FONTES_TSE.sancoes.url}>CEIS e CNEP, no Portal da Transparência</a>.
        </li>
      </ul>

      <h2>Como os dados chegam aqui</h2>
      <ol>
        <li>Uma rotina diária consulta as APIs oficiais.</li>
        <li>Cada resposta original é guardada com data e uma impressão digital (hash SHA-256).</li>
        <li>
          Antes de publicar, testes de sanidade conferem, por exemplo, se vieram entre 500 e 520
          deputados e se todos os 27 estados estão representados. Se algo falhar, a atualização é
          suspensa e o site continua com a versão anterior.
        </li>
        <li>O site é gerado de novo a partir dos dados aprovados.</li>
      </ol>

      <h2 id="apoio">Como mostramos quem apoiou e quem se opôs</h2>
      <p>
        Uma proposta passa por várias votações: urgência, requerimentos, destaques, emendas e a
        votação do texto. Só a votação do texto mostra apoio ou oposição ao conteúdo. Por isso, em
        cada Casa, usamos a votação nominal mais recente cuja descrição oficial fala do projeto, da
        proposta de emenda, da medida provisória ou de um substitutivo, e que não seja de
        requerimento, destaque, emenda avulsa, redação final ou apreciação preliminar.
      </p>
      <p>
        Quem votou Sim aparece como apoiador e quem votou Não, como opositor. A descrição oficial da
        votação aparece sempre ao lado do resultado, para que você possa conferir. Abstenções,
        obstruções e ausências não entram em nenhum dos dois lados. Votações simbólicas, sem
        registro individual, e votações secretas não permitem saber como cada um votou.
      </p>

      <h2 id="resumos">Como fazemos os resumos em palavras simples</h2>
      <p>
        O texto oficial de uma lei é escrito em linguagem jurídica. Para cada proposta, um programa
        envia ao Claude, um modelo de inteligência artificial da Anthropic, a ementa oficial e, quando
        a Câmara publica, o texto integral como foi apresentado. O pedido é que ele explique o que a
        proposta faz em palavras do dia a dia, sem opinar se é boa ou ruim e sem acrescentar nada
        que não esteja no texto.
      </p>
      <p>
        O resumo é gerado uma vez e guardado no repositório público do site, onde qualquer pessoa
        pode ver o histórico e propor correções. Quando a ementa oficial muda, o resumo antigo sai do
        ar até ser refeito. Resumos feitos por IA podem errar: o texto oficial aparece sempre logo
        abaixo, com o link para a ficha na Câmara ou no Senado, e é ele que vale. Mudanças feitas
        durante a tramitação, como substitutivos, podem não estar no resumo.
      </p>

      <h2 id="temas">Como separamos os projetos por assunto</h2>
      <p>
        Cada projeto tem um assunto principal (saúde, segurança, impostos e outros dez temas do dia a
        dia) e até dois secundários, para aparecer também neles. A base é a classificação oficial: a
        Câmara marca cada proposição com temas como &quot;Direito Penal e Processual Penal&quot;, e o
        Senado com classificações como &quot;Política Social / Saúde&quot;. Um programa traduz esses
        nomes para os temas do site, com regras fixas que ficam no repositório público.
      </p>
      <p>
        Como um projeto costuma ter vários temas oficiais sem dizer qual pesa mais, o assunto
        principal é escolhido pelo Claude junto com o resumo, pelo efeito maior no dia a dia e não
        pela lei que o texto altera. Quando a escolha parece errada, corrigimos à mão num arquivo
        público, que vale sobre as outras duas fontes. Projetos sem nenhuma classificação ficam em
        &quot;Outros&quot; até ganharem uma.
      </p>

      <h2 id="tse">Como ligamos cada parlamentar ao TSE e às sanções</h2>
      <p>
        O TSE identifica cada candidato pelo CPF. O CPF dos deputados vem da própria Câmara; o
        dos senadores, que o Senado não publica, vem da candidatura de 2018 ou 2022 com o mesmo
        nome civil, o mesmo estado e o cargo de senador ou suplente. Quando um nome leva a mais
        de uma pessoa, o perfil fica sem esses dados, em vez de arriscar um erro.
      </p>
      <p>
        Com o CPF, juntamos todas as candidaturas desde 1994, em qualquer cargo. O TSE não
        publica o CPF de 1994 nem das eleições de 2024 em diante; nesses anos a pessoa é achada
        pelo título de eleitor ou pelo nome completo com a data de nascimento. Candidaturas
        anteriores a 1994 não estão nos arquivos abertos, então &quot;primeira candidatura&quot;
        quer dizer a primeira desde 1994.
      </p>
      <p>
        O mesmo CPF é procurado nos cadastros de sanções da CGU (CEIS e CNEP). O CPF serve só
        para cruzar as fontes e não aparece no site.
      </p>

      <h2>O que o site não publica</h2>
      <ul>
        <li>Relações amorosas e outros aspectos da vida privada.</li>
        <li>CPF, cor ou raça, estado civil e outros dados pessoais que o TSE recebe dos candidatos.</li>
        <li>Acusações sem documento oficial. Processos só entram com revisão humana e com o status exato.</li>
        <li>Opiniões apresentadas como fato. Avaliações, quando existirem, terão metodologia própria.</li>
      </ul>

      <h2 id="correcao">Correções e direito de resposta</h2>
      <p>
        Se um dado estiver errado ou desatualizado, abra um pedido no{" "}
        <a href="https://github.com/diogo-valongo/entenda-politica-brasil/issues">
          repositório do projeto
        </a>{" "}
        com o link da página e da fonte oficial correta. Quando o erro estiver na fonte, indicamos
        isso na página e avisamos o órgão responsável.
      </p>
    </div>
  );
}
