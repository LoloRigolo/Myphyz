import type { Metadata, Viewport } from "next";
import { fontVariables, THEME_COLOR } from "@/styles/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Myphyz", template: "%s · Myphyz" },
  description: "Programmes, séances et stats de muscu — entre potes.",
  appleWebApp: { capable: true, title: "Myphyz", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${fontVariables} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
