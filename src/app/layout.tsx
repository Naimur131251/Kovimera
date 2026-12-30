import type { Metadata, Viewport } from "next";
import { config } from "@/lib/config";
import { AuthProvider } from "@/lib/auth";
import { Splash } from "@/components/splash";
import { PwaManager } from "@/components/pwa";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(config.siteUrl),
  title: {
    default: `${config.name} — ${config.tagline}`,
    template: `%s · ${config.name}`,
  },
  description: config.description,
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: config.name },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: config.logo, type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: `${config.name} — ${config.tagline}`,
    description: config.description,
    type: "website",
    images: [{ url: config.ogImage, width: 1200, height: 630, alt: config.name }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${config.name} — ${config.tagline}`,
    description: config.description,
    images: [config.ogImage],
  },
};

export const viewport: Viewport = {
  themeColor: "#081426",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <AuthProvider>
          <Splash />
          <PwaManager />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
