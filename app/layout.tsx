import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/app/components/ui/sonner";
import { GlobalLoader } from "@/app/components/GlobalLoader";
import { NavigationProgressProvider } from "@/app/components/NavigationProgress";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const preferredRegion = "bom1";

export const metadata: Metadata = {
  title: "Mentora",
  description: "Mentoring Management System",
  icons: {
    icon: "/Mentora_Logo.svg",
    shortcut: "/Mentora_Logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <NavigationProgressProvider>
          {children}
          <GlobalLoader />
          <Toaster />
        </NavigationProgressProvider>
      </body>
    </html>
  );
}
