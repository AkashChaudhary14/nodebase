import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Nodebase MVP",
  description: "AI workflow automation MVP",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
