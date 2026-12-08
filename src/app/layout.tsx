import type { Metadata } from "next";
import Script from "next/script";
// Self-hosted fonts: no network call to Google Fonts at build time (venue wifi safe).
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "Course Cram",
  description: "Turn your class materials into a checked study path: Watch, Practice, Test.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <Script id="course-cram-theme" strategy="beforeInteractive">{`try {
          var savedTheme = localStorage.getItem('course-cram-theme');
          if (savedTheme === 'dark' || savedTheme === 'light') document.documentElement.dataset.theme = savedTheme;
        } catch {}`}</Script>
        {children}
      </body>
    </html>
  );
}
