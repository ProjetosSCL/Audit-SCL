/** Regras puras do perfil da franquia (validação e normalização), usadas no servidor e nos testes. */
export interface FranchiseProfile {
  id: string; display_name: string; is_active: boolean;
  cnpj: string | null; responsible_leader: string | null; phone: string | null;
  address: string | null; notes: string | null; photo_url: string | null;
}
export type ProfileFields = Pick<FranchiseProfile, "cnpj" | "responsible_leader" | "phone" | "address" | "notes" | "photo_url">;
export const PROFILE_COLUMNS = "id,display_name,is_active,cnpj,responsible_leader,phone,address,notes,photo_url";

const digits = (s: string) => s.replace(/\D/g, "");

export function isValidCnpj(input: string): boolean {
  const d = digits(input);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dv = (base: string, weights: number[]) => {
    const r = base.split("").reduce((a, c, i) => a + Number(c) * (weights[i] as number), 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return dv(d.slice(0, 12), w1) === Number(d[12]) && dv(d.slice(0, 13), [6, ...w1]) === Number(d[13]);
}
export const formatCnpj = (input: string) => {
  const d = digits(input);
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : null;
};

const LIMITS = { responsible_leader: 120, phone: 30, address: 300, notes: 2000, photo_url: 500 } as const;
type Raw = Partial<Record<keyof ProfileFields, string | null | undefined>>;

/** Campos ausentes (undefined) não mudam; vazio vira null; CNPJ é validado e padronizado; a foto precisa ser https. */
export function normalizeProfile(input: Raw): { ok: true; patch: Partial<ProfileFields> } | { ok: false; error: string } {
  const patch: Partial<ProfileFields> = {};
  for (const key of ["responsible_leader", "phone", "address", "notes", "photo_url"] as const) {
    const raw = input[key];
    if (raw === undefined) continue;
    const v = (raw ?? "").trim();
    if (v.length > LIMITS[key]) return { ok: false, error: `Texto longo demais em ${key}.` };
    if (key === "photo_url" && v && !/^https:\/\/\S+$/.test(v)) return { ok: false, error: "A foto precisa ser um link que comece com https://." };
    patch[key] = v || null;
  }
  if (input.cnpj !== undefined) {
    const v = (input.cnpj ?? "").trim();
    if (!v) patch.cnpj = null;
    else if (!isValidCnpj(v)) return { ok: false, error: "CNPJ inválido. Confira os dígitos." };
    else patch.cnpj = formatCnpj(v);
  }
  return { ok: true, patch };
}
