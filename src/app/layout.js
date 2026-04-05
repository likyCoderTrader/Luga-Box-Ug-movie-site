import { Inter, Outfit } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: '--font-body' });
const outfit = Outfit({ subsets: ["latin"], variable: '--font-heading' });

export const metadata = {
  title: "LugaBox — Stream Translated Movies",
  description: "Discover the finest collection of VJ translated movies. Stream action, comedy, drama and more in Luganda.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link href="https://cdn.jsdelivr.net/npm/remixicon@3.5.0/fonts/remixicon.css" rel="stylesheet" />
      </head>
      <body suppressHydrationWarning className={`${inter.variable} ${outfit.variable}`} style={{ fontFamily: 'var(--font-body)' }}>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
