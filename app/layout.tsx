import type { Metadata } from "next";
import "./globals.css";
import "./home-v2.css";

export const metadata: Metadata = {
  title: "PARTY GAME CLUB｜Gather. Play. Repeat.",
  description: "為每一次相聚，創造值得記住的時刻。探索朋友聚會的派對遊戲收藏。",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
