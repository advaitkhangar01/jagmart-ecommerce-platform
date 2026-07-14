import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JAGMART — Hyperlocal Commerce Operating System",
  description: "Enterprise multi-store dark-store operations, inventory ledgering, checkout payments, and delivery partner OTP confirmations platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
