import type { Metadata } from "next";
import AppShell from "@/components/AppShell";
import Providers from "@/components/Providers";
import "@/styles/index.css";
import "@/styles/responsive.css";
import "@/styles/polish.css";

export const metadata: Metadata = { title: "Zuvi", icons: "/brand/favicon.svg" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}