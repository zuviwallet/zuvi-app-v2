"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowLeftRight, CandlestickChart, Moon, Sun, UserRound, Wallet } from "lucide-react";
import { Logo } from "./Logo";
import WalletButton from "./WalletButton";

const nav = [
  { to: "/wallet", label: "Wallet", Icon: Wallet },
  { to: "/swap", label: "Swap", Icon: ArrowLeftRight },
  { to: "/trade", label: "Trade", Icon: CandlestickChart },
  { to: "/profile", label: "Profile", Icon: UserRound },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [dark, setDark] = useState(false);
  function toggle() {
    document.body.classList.toggle("dark", !dark);
    setDark(!dark);
  }
  return (
    <div className="app-frame">
      <header className="topbar">
        <div className="top-actions"><Logo /></div>
        <div className="top-actions">
          <button type="button" className="icon-button" onClick={toggle} aria-label="Change theme">
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <WalletButton />
        </div>
      </header>
      <main className="page-content">{children}</main>
      <nav className="bottom-nav" aria-label="Main navigation">
        {nav.map(({ to, label, Icon }) => (
          <Link key={to} href={to} className={path === to ? "nav-item active" : "nav-item"}>
            <Icon size={18} /><span>{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}