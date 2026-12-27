import Link from "next/link";

export default function Nav() {
  return (
    <nav>
      <Link href="/wallet">Wallet</Link>
      <Link href="/swap">Swap</Link>
      <Link href="/trade">Trade</Link>
      <Link href="/profile">Profile</Link>
    </nav>
  );
}