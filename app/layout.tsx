import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Inter_Tight } from "next/font/google";
import ServiceWorker from "@/components/ServiceWorker";
import "./globals.css";

const grotesk = Inter_Tight({ variable: "--font-grotesk", subsets: ["latin"] });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", weight: ["400", "500", "600"], subsets: ["latin"] });

export const metadata: Metadata = {
  title: "UHF TV",
  description: "Personal desktop television",
  appleWebApp: { capable: true, title: "UHF TV", statusBarStyle: "black" },
};

export const viewport: Viewport = { themeColor: "#0a0a09" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${grotesk.variable} ${mono.variable} antialiased`}>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
