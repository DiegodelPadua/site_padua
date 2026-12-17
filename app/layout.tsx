import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CartProvider } from "./context/CartContext";
import LinksPoliticas from "./componentes/politicas/LinksPoliticas";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "Pádua.Culture",
  metadataBase: new URL("https://paduaculture.com.br"),
  title: {
    default: "Pádua.Culture",
    template: "%s | Pádua.Culture",
  },
  description: "Conheça as peças da Pádua.Culture e compre na loja oficial.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Pádua.Culture",
    title: "Pádua.Culture",
    description: "Conheça as peças da Pádua.Culture e compre na loja oficial.",
  },
  twitter: {
    card: "summary",
    title: "Pádua.Culture",
    description: "Conheça as peças da Pádua.Culture e compre na loja oficial.",
  },
};

// Define explicitamente o tipo das propriedades do layout principal.
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <CartProvider>
          {children}
        </CartProvider>
        <LinksPoliticas />
      </body>
    </html>
  );
}
