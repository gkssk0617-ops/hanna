import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "EduCraft - 나만의 교육용 웹앱 만들기",
  description: "선생님들을 위한 가장 쉽고 직관적인 교육용 웹앱 스타터 템플릿입니다. Vercel로 즉시 배포 가능합니다.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50 transition-colors duration-300 selection:bg-indigo-500 selection:text-white">
        {/* Sticky Header */}
        <header className="sticky top-0 z-50 w-full backdrop-blur-md bg-white/70 dark:bg-zinc-950/70 border-b border-zinc-200/50 dark:border-zinc-800/50 transition-colors duration-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            {/* Logo */}
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 bg-clip-text text-transparent hover:opacity-85 transition-opacity cursor-pointer">
                🎓 EduCraft
              </span>
            </div>

            {/* Navigation */}
            <nav className="flex items-center gap-2 sm:gap-6 text-sm font-medium">
              <a
                href="#"
                className="px-3 py-2 rounded-lg text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/50 transition-all duration-200"
              >
                홈
              </a>
              <a
                href="#features"
                className="px-3 py-2 rounded-lg text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/50 transition-all duration-200"
              >
                기능 예시
              </a>
            </nav>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-grow flex flex-col justify-center">
          {children}
        </main>

        {/* Footer */}
        <footer className="w-full bg-white dark:bg-zinc-950 border-t border-zinc-200/50 dark:border-zinc-800/50 transition-colors duration-300">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-zinc-500 dark:text-zinc-400 text-center sm:text-left">
              &copy; {new Date().getFullYear()} EduCraft. All rights reserved.
            </p>
            <div className="flex gap-6 text-xs text-zinc-400 dark:text-zinc-500">
              <a href="#" className="hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors">이용약관</a>
              <a href="#" className="hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors">개인정보처리방침</a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
