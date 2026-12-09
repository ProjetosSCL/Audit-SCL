import { useState } from "react";

export function FranchisePhoto({ url, name, size = "h-16 w-16" }: { url: string | null; name: string; size?: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return <div aria-hidden className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground`}>{name.split(" - ").pop()?.slice(0, 2)}</div>;
  return <img src={url} alt={`Foto de ${name}`} referrerPolicy="no-referrer" onError={() => setFailed(true)} className={`${size} shrink-0 rounded-full border border-white/60 object-cover`} />;
}
