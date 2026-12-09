import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { monthLabel, monthOptions } from "@/lib/months";

/** Seletor de mês único para todas as telas (YYYY-MM). */
export function MonthPicker({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const options = monthOptions(12);
  if (!options.includes(value)) options.push(value);
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label="Mês de referência" className="w-[190px] capitalize bg-card"><SelectValue /></SelectTrigger>
      <SelectContent>{options.map((m) => <SelectItem key={m} value={m} className="capitalize">{monthLabel(m)}</SelectItem>)}</SelectContent>
    </Select>
  );
}
