import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PageFlow Pro - Landing Page Builder",
  description:
    "Create, publish and track landing pages with PageFlow Pro.",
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