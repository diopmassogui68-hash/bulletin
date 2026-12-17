import type { Metadata } from "next";
import { Lexend } from "next/font/google";
import { Toasts } from "@/components/Toast";
import "./globals.css";

// Lexend : police pensée pour la lisibilité, chiffres nets (zéro non barré).
const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "Cahier de notes",
  description: "Notes, moyennes et classements de la classe",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${lexend.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <Toasts>{children}</Toasts>
      </body>
    </html>
  );
}
