import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "75 Hard Challenge",
  description: "Mastermind group 75-day challenge tracker",
  icons: {
    icon: "/scaling-studio-logo.png",
    apple: "/scaling-studio-logo.png",
    shortcut: "/scaling-studio-logo.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className={`${inter.className} min-h-full bg-gray-50 antialiased`}>
        {children}
      </body>
    </html>
  );
}
