import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Smart Budget Dashboard",
  description:
    "Minimalist, sub-5-second expense capture and real-time budget tracking.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Quick Budget",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#F5F5F7",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#F5F5F7] text-[#1D1D1F]">
        {children}
      </body>
    </html>
  );
}
