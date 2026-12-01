/** Meses no formato YYYY-MM (a única fonte de datas de referência da interface). */
export const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
export const monthOptions = (count = 12): string[] =>
  Array.from({ length: count }, (_, i) => {
    const d = new Date(new Date().getFullYear(), new Date().getMonth() - i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
export const monthLabel = (m: string) => {
  const [y, mm] = m.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(y as number, (mm as number) - 1, 1));
};
