"use client";
import { useState } from "react";
import { ChevronDown, Globe } from "lucide-react";
import { ChainIcon } from "./TokenIcon";
import { evmChains, SOLANA_ID } from "@/lib/balances";

const options = [
  { id: 0, name: "All networks" },
  ...evmChains.map((c) => ({ id: c.id as number, name: c.name as string })),
  { id: SOLANA_ID, name: "Solana" },
];

export function ChainSelect({ value, onChange }: { value: number; onChange(id: number): void }) {
  const [open, setOpen] = useState(false);
  const icon = (id: number) => id !== 0 ? <ChainIcon id={id} /> : <Globe size={18} />;

  return (
    <div className="chain-select">
      <button type="button" className="chain-pill" aria-expanded={open} onClick={() => setOpen(!open)}>
        {icon(value)}{options.find((o) => o.id === value)?.name}<ChevronDown size={14} />
      </button>
      {open && <div className="chain-menu">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => { onChange(o.id); setOpen(false); }}>{icon(o.id)}{o.name}</button>
        ))}
      </div>}
    </div>
  );
}