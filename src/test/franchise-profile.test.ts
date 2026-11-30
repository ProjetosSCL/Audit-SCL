import { describe, it, expect } from "vitest";
import { formatCnpj, isValidCnpj, normalizeProfile } from "@/lib/franchise-profile";

describe("Perfil da franquia", () => {
  it("valida os dígitos do CNPJ e rejeita sequências repetidas", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11222333000181")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
    expect(isValidCnpj("123")).toBe(false);
  });
  it("padroniza o CNPJ", () => {
    expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(formatCnpj("123")).toBeNull();
  });
  it("normaliza: vazio vira null, ausente não muda, CNPJ válido é formatado", () => {
    const r = normalizeProfile({ cnpj: "11222333000181", responsible_leader: "  Ana  ", phone: "", notes: undefined });
    expect(r).toEqual({ ok: true, patch: { cnpj: "11.222.333/0001-81", responsible_leader: "Ana", phone: null } });
  });
  it("recusa CNPJ inválido, foto sem https e textos longos", () => {
    expect(normalizeProfile({ cnpj: "11222333000182" })).toMatchObject({ ok: false });
    expect(normalizeProfile({ photo_url: "http://exemplo.com/a.png" })).toMatchObject({ ok: false });
    expect(normalizeProfile({ photo_url: "javascript:alert(1)" })).toMatchObject({ ok: false });
    expect(normalizeProfile({ notes: "x".repeat(2001) })).toMatchObject({ ok: false });
  });
  it("aceita foto https e limpa a foto com vazio", () => {
    expect(normalizeProfile({ photo_url: "https://exemplo.com/a.webp" })).toEqual({ ok: true, patch: { photo_url: "https://exemplo.com/a.webp" } });
    expect(normalizeProfile({ photo_url: "" })).toEqual({ ok: true, patch: { photo_url: null } });
  });
});
