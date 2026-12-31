import type { Metadata } from "next";
import { Suspense } from "react";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import Navbar from "@/components/Navbar/Navbar";
import Footer from "@/components/Footer/Footer";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "UNSAAC - Portal TUPA Digital | Sistema de Trámite Documentario",
    template: "%s | TUPA UNSAAC",
  },
  description:
    "Consulte los requisitos oficiales, tarifas, plazos y modalidades de tramitación de la Universidad Nacional de San Antonio Abad del Cusco (TUPA).",
  keywords: [
    "UNSAAC",
    "TUPA",
    "Trámite Documentario",
    "Cusco",
    "Universidad",
    "Procedimientos Administrativos",
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900">
        <a href="#contenido-principal" className="skipLink">
          Saltar al contenido principal
        </a>
        <AuthProvider>
          <Suspense fallback={null}>
            <Navbar />
          </Suspense>
          <main id="contenido-principal" tabIndex={-1} className="flex flex-1 flex-col">
            {children}
          </main>
          <Suspense fallback={null}>
            <Footer />
          </Suspense>
        </AuthProvider>
      </body>
    </html>
  );
}
