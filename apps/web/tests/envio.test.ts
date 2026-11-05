import { describe, expect, it } from "vitest";

import { atalhosEnvio, textoParaCopiar } from "@/lib/envio";

const msg = { email: "dep.ana@camara.leg.br", assunto: "Peço seu voto: PL 1/2025", corpo: "Olá,\n\nlinha & outra" };

describe("atalhos de envio", () => {
  it("oferece Gmail, Outlook e aplicativo, nessa ordem", () => {
    expect(atalhosEnvio(msg).map((a) => a.id)).toEqual(["gmail", "outlook", "app"]);
  });

  it("preenche destinatário, assunto e texto em cada atalho", () => {
    const [gmail, outlook, app] = atalhosEnvio(msg);
    const g = new URL(gmail.href);
    expect(g.origin).toBe("https://mail.google.com");
    expect(g.searchParams.get("to")).toBe(msg.email);
    expect(g.searchParams.get("su")).toBe(msg.assunto);
    expect(g.searchParams.get("body")).toBe(msg.corpo);
    const o = new URL(outlook.href);
    expect(o.searchParams.get("to")).toBe(msg.email);
    expect(o.searchParams.get("subject")).toBe(msg.assunto);
    expect(o.searchParams.get("body")).toBe(msg.corpo);
    expect(app.href.startsWith("mailto:dep.ana@camara.leg.br?subject=")).toBe(true);
    expect(decodeURIComponent(app.href.split("body=")[1])).toBe(msg.corpo);
  });

  it("funciona sem destinatário (página Aprenda)", () => {
    const [gmail, , app] = atalhosEnvio({ ...msg, email: null });
    expect(new URL(gmail.href).searchParams.has("to")).toBe(false);
    expect(app.href.startsWith("mailto:?subject=")).toBe(true);
  });

  it("copia assunto e texto juntos", () => {
    expect(textoParaCopiar(msg)).toBe(`Assunto: ${msg.assunto}\n\n${msg.corpo}`);
  });
});
