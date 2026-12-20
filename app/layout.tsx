import type { Metadata } from "next";
import "./globals.css";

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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-full antialiased" style={{ background: 'var(--color-bg)', color: 'var(--color-text)', fontFamily: 'var(--font-body)' }}>
        {children}
      </body>
    </html>
  );
}
