/**
 * Atalhos para enviar a mensagem gerada no site.
 *
 * Um link `mailto:` só funciona quando o computador tem um programa de e-mail
 * configurado. Quem usa e-mail pelo navegador (Gmail, Outlook na web) clica e
 * nada acontece. Por isso oferecemos, lado a lado, a escrita direta no Gmail e
 * no Outlook, o `mailto:` para quem tem aplicativo e a cópia do texto e do endereço.
 */
export interface Envio {
  email?: string | null;
  assunto: string;
  corpo: string;
}

export interface AtalhoEnvio {
  id: "gmail" | "outlook" | "app";
  rotulo: string;
  href: string;
}

function consulta(pares: Record<string, string>): string {
  return Object.entries(pares)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
}

export function atalhosEnvio({ email, assunto, corpo }: Envio): AtalhoEnvio[] {
  const para = email ?? "";
  return [
    {
      id: "gmail",
      rotulo: "Gmail",
      href: `https://mail.google.com/mail/?${consulta({ view: "cm", fs: "1", to: para, su: assunto, body: corpo })}`,
    },
    {
      id: "outlook",
      rotulo: "Outlook",
      href: `https://outlook.live.com/mail/0/deeplink/compose?${consulta({ to: para, subject: assunto, body: corpo })}`,
    },
    {
      id: "app",
      rotulo: "Aplicativo de e-mail",
      href: `mailto:${para}?${consulta({ subject: assunto, body: corpo })}`,
    },
  ];
}

/** Texto completo para colar em qualquer lugar (e-mail, formulário, rede social). */
export function textoParaCopiar({ assunto, corpo }: Envio): string {
  return `Assunto: ${assunto}\n\n${corpo}`;
}

/**
 * Copia para a área de transferência. Tenta a API moderna e, se o navegador
 * bloquear (permissão negada, página sem HTTPS, navegador antigo), usa o método antigo.
 */
export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = texto;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
