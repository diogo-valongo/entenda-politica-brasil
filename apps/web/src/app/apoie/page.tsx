import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";

import { CopiarPix } from "@/components/CopiarPix";
import { apoioAtivo, carregarApoio, payloadPix } from "@/lib/apoie";

export const metadata: Metadata = { title: "Apoie" };

export default async function Apoie() {
  const apoio = carregarApoio();
  const codigo = apoio.pix ? payloadPix(apoio.pix) : null;
  // QR gerado no build, como SVG: nenhum script de terceiros nem rastreamento na página.
  const qr = codigo ? await QRCode.toString(codigo, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null;

  return (
    <div className="texto">
      <p className="rotulo">Apoie</p>
      <h1>Apoiar o site</h1>
      <p className="lede">
        O Entenda Política Brasil é feito por uma pessoa, sem ligação com partido, candidato ou
        governo. Ele é e continua gratuito. Se ele te ajudou, você pode contribuir, mas não precisa.
      </p>

      {!apoioAtivo(apoio) && <p>As formas de apoio ainda não estão disponíveis.</p>}

      {apoio.pix && codigo && qr && (
        <>
          <h2>Pix</h2>
          <p>
            Qualquer valor. Aponte a câmera do app do banco para o código ou copie o código abaixo.
            {apoio.pix.nome && ` O Pix vai para ${apoio.pix.nome}.`}
          </p>
          <div className="pix-qr" role="img" aria-label="QR Code do Pix" dangerouslySetInnerHTML={{ __html: qr }} />
          <CopiarPix codigo={codigo} />
        </>
      )}

      {apoio.mensal && (
        <>
          <h2>Apoio mensal</h2>
          <p>
            Para contribuir todo mês, use o <a href={apoio.mensal.url} rel="noopener">{apoio.mensal.servico}</a>.
            O serviço fica com uma parte de cada contribuição.
          </p>
        </>
      )}

      <h2>O que o apoio não muda</h2>
      <ul>
        <li>O conteúdo. Os dados vêm das mesmas fontes oficiais para todas as pessoas e partidos.</li>
        <li>
          O site não aceita dinheiro de partido, candidato, mandato ou órgão público. Se uma doação
          assim for identificada, ela é devolvida.
        </li>
        <li>Quem apoia não ganha destaque, anúncio nem acesso especial.</li>
      </ul>
      {apoio.custos && <p>Para onde vai o dinheiro: {apoio.custos}</p>}
      <p>
        Encontrou um erro? Isso ajuda tanto quanto uma doação. Veja como pedir correção na{" "}
        <Link href="/metodologia/#correcao">metodologia</Link>.
      </p>
    </div>
  );
}
