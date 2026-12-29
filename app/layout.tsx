import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "一起玩｜Party Game Collection",
  description: "把朋友聚在一起的派對遊戲收藏。",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
