import Papa from "papaparse";

const key = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const MAX_BYTES = 3_200_000; // abaixo do limite de ~4,5 MB por requisição, com folga para o envelope

/**
 * Divide o texto de um CSV do Workinfinity em partes de até `maxBytes`, sem separar as linhas de uma mesma franquia
 * (cada franquia precisa chegar inteira em uma única importação). Mantém o cabeçalho em todas as partes.
 */
export function splitCsvText(text: string, maxBytes = MAX_BYTES): string[] {
  const parsed = Papa.parse<string[]>(text, { delimiter: ";", skipEmptyLines: "greedy" });
  if (parsed.errors.length) return [text];
  const grid = parsed.data;
  const h = grid.findIndex((r) => r.some((c) => key(String(c ?? "")) === "chamado"));
  if (h < 0) return [text];
  const p = (grid[h] ?? []).findIndex((c) => key(String(c ?? "")) === "prestador");
  if (p < 0) return [text];
  const pre = grid.slice(0, h + 1);
  const groups = new Map<string, string[][]>();
  for (const r of grid.slice(h + 1)) {
    const name = String(r[p] ?? "").trim().replace(/\s+/g, " ").toUpperCase();
    const g = groups.get(name);
    if (g) g.push(r); else groups.set(name, [r]);
  }
  if (groups.size <= 1) return [text];
  const enc = new TextEncoder();
  const unparse = (rows: string[][]) => Papa.unparse(rows, { delimiter: ";", newline: "\r\n" });
  const chunks: string[][][] = [];
  let current: string[][] = [], size = enc.encode(unparse(pre)).length;
  for (const rows of groups.values()) {
    const g = enc.encode(unparse(rows)).length;
    if (current.length && size + g > maxBytes) { chunks.push(current); current = []; size = enc.encode(unparse(pre)).length; }
    current.push(...rows);
    size += g;
  }
  if (current.length) chunks.push(current);
  return chunks.map((rows) => unparse([...pre, ...rows]));
}

function decode(buf: ArrayBuffer): string {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); }
  catch { return new TextDecoder("windows-1252").decode(buf); }
}

/** Arquivos pequenos seguem intactos; um CSV grande vira várias partes em UTF-8 (o servidor aceita UTF-8 e Windows-1252). */
export async function splitCsvFile(file: File, maxBytes = MAX_BYTES): Promise<File[]> {
  if (!/\.csv$/i.test(file.name) || file.size <= maxBytes) return [file];
  const chunks = splitCsvText(decode(await file.arrayBuffer()), maxBytes);
  if (chunks.length <= 1) return [file];
  const base = file.name.replace(/\.csv$/i, "");
  return chunks.map((c, i) => new File([c], `${base} (parte ${i + 1} de ${chunks.length}).csv`, { type: "text/csv;charset=utf-8" }));
}
