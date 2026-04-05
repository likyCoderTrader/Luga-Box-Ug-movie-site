import { Inter, Outfit } from "next/font/google";
import { Analytics } from "@vercel/analytics/react";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: '--font-body' });
const outfit = Outfit({ subsets: ["latin"], variable: '--font-heading' });

export const metadata = {
  metadataBase: new URL("https://lugabox.com"),
  title: "LugaBox — Premium Translated Movies & Series",
  description: "Discover the finest collection of VJ translated cinematic content. Stream action, comedy, horror, and drama in Luganda. Featuring VJ Junior, VJ Jingo, VJ Ice P, and more.",
  keywords: ["VJ translated movies", "Luganda movies", "VJ Junior", "VJ Jingo", "Action movies Luganda", "LugaBox"],
  openGraph: {
    title: "LugaBox — Premium Translated Movies",
    description: "Experience cinema in your native language with top-quality translations.",
    url: "https://lugabox.com",
    siteName: "LugaBox",
    images: [{ url: "/logo-full.png", width: 800, height: 600 }],
    locale: "en_UG",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "LugaBox — Translated Movies",
    description: "Stream premium VJ translated movies.",
    images: ["/logo-full.png"],
  },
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
