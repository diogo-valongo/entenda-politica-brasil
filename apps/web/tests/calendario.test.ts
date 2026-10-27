import { describe, expect, it } from "vitest";

import { eventosDoAno, gerarIcs, proximosEventos } from "@/lib/calendario";

const datas = (ano: number) => Object.fromEntries(eventosDoAno(ano).map((e) => [e.id.replace(`-${ano}`, ""), e.data]));

describe("calendário político", () => {
  it("calcula as eleições no primeiro e no último domingo de outubro", () => {
    expect(datas(2026)).toMatchObject({ "eleicao-geral": "2026-10-04", "segundo-turno": "2026-10-25" });
    expect(datas(2028)).toMatchObject({ "eleicao-municipal": "2028-10-01", "segundo-turno": "2028-10-29" });
    expect(datas(2027)["eleicao-geral"]).toBeUndefined();
  });

  it("põe as posses nos anos certos", () => {
    expect(datas(2027)).toMatchObject({ "posse-presidente": "2027-01-05", "posse-governadores": "2027-01-06", mesas: "2027-02-01" });
    expect(datas(2028)["posse-presidente"]).toBeUndefined();
    expect(datas(2028).mesas).toBeUndefined();
    expect(datas(2029)["posse-prefeitos"]).toBe("2029-01-01");
  });

  it("o recesso de fim de ano termina em fevereiro do ano seguinte", () => {
    const recesso = eventosDoAno(2026).find((e) => e.id === "recesso-fim-2026");
    expect(recesso).toMatchObject({ data: "2026-12-23", fim: "2027-02-01" });
  });

  it("lista os próximos 12 meses, incluindo o que está em curso", () => {
    const eventos = proximosEventos("2027-01-10");
    expect(eventos[0].id).toBe("recesso-fim-2026");
    expect(eventos.every((e) => e.data <= "2028-01-10")).toBe(true);
    expect(eventos.map((e) => e.data)).toEqual([...eventos.map((e) => e.data)].sort());
  });

  it("gera um .ics válido", () => {
    const ics = gerarIcs(eventosDoAno(2027).slice(0, 2));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270105");
    expect(ics).toContain("DTEND;VALUE=DATE:20270106");
  });
});
