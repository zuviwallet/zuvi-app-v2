import type { Metadata } from "next";
import AppShell from "@/components/AppShell";
import Providers from "@/components/Providers";
import "@/styles/index.css";
import "@/styles/responsive.css";
import "@/styles/polish.css";

export const metadata: Metadata = { title: "Zuvi", icons: "/brand/favicon.svg" };

// Temporary: shows errors on the screen. Written in old JavaScript so old phones can run it.
const debug = `
if (location.search.indexOf("debug") > -1) (function () {
  var lines = [navigator.userAgent], box;
  function show(text) {
    if (text) lines.push(String(text).slice(0, 300));
    if (!document.body) return;
    if (!box) {
      box = document.createElement("pre");
      box.style.cssText = "position:fixed;left:0;right:0;bottom:0;max-height:60%;overflow:auto;z-index:99999;margin:0;padding:8px;background:#000;color:#0f0;font-size:11px;white-space:pre-wrap";
      document.body.appendChild(box);
    }
    box.textContent = lines.join("\\n\\n");
  }
  window.addEventListener("error", function (e) {
    var t = e.target;
    if (t && t !== window) show("Failed to load: " + (t.src || t.href));
    else show("Error: " + e.message + " at " + e.filename + ":" + e.lineno + ":" + e.colno);
  }, true);
  window.addEventListener("unhandledrejection", function (e) { show("Rejected: " + (e.reason && (e.reason.message || e.reason))); });
  var old = console.error;
  console.error = function () { show("Console: " + Array.prototype.join.call(arguments, " ")); old.apply(console, arguments); };
  setTimeout(function () { show("20 seconds passed"); }, 20000);
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script dangerouslySetInnerHTML={{ __html: debug }} />
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}