import type { Metadata } from "next";
import "./globals.css";
import { AdminStateProvider } from "@/components/providers/AdminStateProvider";
import { AdminShell } from "@/components/AdminShell";

export const metadata: Metadata = {
  title: "AMIN Perfumes — Admin & Manager Portal",
  description:
    "Standalone AMIN Perfumes Executive Admin & Manager Portal connected to Supabase & Backend API.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full bg-[#FAF8F4] text-[#141414]">
        <AdminStateProvider>
          <AdminShell>{children}</AdminShell>
        </AdminStateProvider>
      </body>
    </html>
  );
}

