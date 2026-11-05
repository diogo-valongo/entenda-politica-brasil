"use client";

import { useEffect, useState } from "react";

import { atalhosEnvio, copiar, textoParaCopiar, type Envio } from "@/lib/envio";

type Copia = "texto" | "email" | "falhou" | null;

/** Botões para mandar a mensagem: copiar, abrir no Gmail/Outlook ou no aplicativo de e-mail. */
export default function EnviarMensagem({ email, assunto, corpo }: Envio) {
  const [copia, setCopia] = useState<Copia>(null);
  useEffect(() => setCopia(null), [assunto, corpo]);

  async function copiarTexto() {
    setCopia((await copiar(textoParaCopiar({ assunto, corpo }))) ? "texto" : "falhou");
  }
  async function copiarEmail() {
    if (email) setCopia((await copiar(email)) ? "email" : "falhou");
  }

  return (
    <div className="envio">
      {email && (
        <p className="envio-para">
          <b>Para:</b> <span className="envio-email">{email}</span>{" "}
          <button type="button" className="botao-texto" onClick={copiarEmail}>
            {copia === "email" ? "E-mail copiado" : "Copiar e-mail"}
          </button>
        </p>
      )}
      <div className="mensagem-acoes">
        <button type="button" className="botao" onClick={copiarTexto}>
          {copia === "texto" ? "Texto copiado" : "Copiar texto"}
        </button>
      </div>
      <p className="envio-rotulo">Ou abra já preenchida no:</p>
      <div className="mensagem-acoes">
        {atalhosEnvio({ email, assunto, corpo }).map((a) => (
          <a
            key={a.id}
            className="botao secundario"
            href={a.href}
            {...(a.id === "app" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
          >
            {a.rotulo}
          </a>
        ))}
      </div>
      {copia === "falhou" && (
        <p className="envio-aviso" role="status">
          Seu navegador não deixou copiar. Selecione o texto acima com o dedo ou o mouse e copie manualmente.
        </p>
      )}
      <p className="discreto">
        Se nada abrir, copie o texto{email ? " e o e-mail" : ""} e cole no e-mail que você usa. Nada do que você digita
        sai do seu navegador.
      </p>
    </div>
  );
}
