import { describe, expect, it } from "vitest";
import { computeAvailableSlots } from "../availability";
import { normalizePhone, formatCents } from "../format";
import { toggleSmartServiceSelection } from "../service-selection";

describe("computeAvailableSlots", () => {
  it("retorna vazio quando a barbearia esta fechada", () => {
    const slots = computeAvailableSlots({
      isOpen: false,
      openTime: "09:00",
      closeTime: "20:00",
      durationMinutes: 30,
      busyIntervals: [],
    });
    expect(slots).toEqual([]);
  });

  it("respeita intervalo de almoco e agendamentos existentes", () => {
    const slots = computeAvailableSlots({
      isOpen: true,
      openTime: "09:00",
      closeTime: "14:00",
      breakStart: "12:00",
      breakEnd: "13:00",
      durationMinutes: 60, // Corte + Barba + Sobrancelha
      stepMinutes: 30,
      busyIntervals: [{ startMinutes: 10 * 60, endMinutes: 11 * 60 }],
    });

    const times = slots.map((s) => s.time);
    // 09:00-10:00 livre; 09:30-10:30 conflita; 10:00-11:00 ocupado; 11:00-12:00 livre; 12:00-13:00 almoco; 13:00-14:00 livre
    expect(times).toEqual(["09:00", "11:00", "13:00"]);
  });

  it("gera blocos de 1 em 1 hora respeitando pausa 12:00-13:00", () => {
    const slots = computeAvailableSlots({
      isOpen: true,
      openTime: "09:00",
      closeTime: "15:00",
      breakStart: "12:00",
      breakEnd: "13:00",
      durationMinutes: 60,
      stepMinutes: 60,
      busyIntervals: [],
    });
    expect(slots.map((s) => s.time)).toEqual(["09:00", "10:00", "11:00", "13:00", "14:00"]);
  });

  it("respeita minStartMinutes quando e hoje", () => {
    const slots = computeAvailableSlots({
      isOpen: true,
      openTime: "09:00",
      closeTime: "11:00",
      durationMinutes: 30,
      stepMinutes: 30,
      busyIntervals: [],
      minStartMinutes: 10 * 60,
    });
    expect(slots.map((s) => s.time)).toEqual(["10:00", "10:30"]);
  });
});

describe("format helpers", () => {
  it("normaliza telefone brasileiro corretamente", () => {
    expect(normalizePhone("(11) 99999-8888")).toBe("5511999998888");
    expect(normalizePhone("5511988887777")).toBe("5511988887777");
  });

  it("formata centavos para BRL", () => {
    expect(formatCents(4000)).toContain("40,00");
  });
});

describe("toggleSmartServiceSelection", () => {
  const services = [
    { id: "1", slug: "corte-masculino", name: "Corte Masculino" },
    { id: "2", slug: "corte-mais-barba", name: "Corte + Barba" },
    { id: "3", slug: "barba-completa", name: "Barba Completa" },
    { id: "4", slug: "sobrancelha-navalha", name: "Sobrancelha na Navalha" },
    { id: "5", slug: "corte-barba-sobrancelha", name: "Corte + Barba + Sobrancelha" },
  ];

  it("une Corte + Barba Completa automaticamente no combo Corte + Barba", () => {
    const res = toggleSmartServiceSelection(["1"], "3", services);
    expect(res.ids).toEqual(["2"]);
    expect(res.notice).toContain("Corte + Barba");
  });

  it("une (Corte + Barba) + Sobrancelha no combo completo", () => {
    const res = toggleSmartServiceSelection(["2"], "4", services);
    expect(res.ids).toEqual(["5"]);
    expect(res.notice).toContain("Corte + Barba + Sobrancelha");
  });

  it("nao duplica Barba quando Corte + Barba ja esta selecionado", () => {
    const res = toggleSmartServiceSelection(["2"], "3", services);
    expect(res.ids).toEqual(["2"]);
  });
});
