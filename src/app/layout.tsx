import type { Metadata } from "next";
import "./globals.css";
import { NetworkBanner } from "@/components/common/NetworkBanner";

export const metadata: Metadata = {
  title: "HEMA - Smart Restaurant System",
  description: "Next-generation QR ordering, real-time KDS, waiter companion & POS analytics.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased bg-slate-50 text-slate-900 selection:bg-orange-500 selection:text-white">
        <NetworkBanner />
        {children}
      </body>
    </html>
  );
}
