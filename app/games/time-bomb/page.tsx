export default function TimeBombPage() {
  return (
    <main style={{ position: "fixed", inset: 0, background: "#09090b" }}>
      <iframe
        title="Time Bomb Party"
        src="/time-bomb/index.html"
        allow="autoplay; clipboard-read; clipboard-write"
        style={{ display: "block", width: "100%", height: "100%", border: 0 }}
      />
      <a
        href="/"
        aria-label="返回遊戲收藏"
        style={{
          position: "fixed",
          zIndex: 10,
          top: "max(10px, env(safe-area-inset-top))",
          left: "10px",
          padding: "9px 12px",
          borderRadius: "9px",
          background: "rgba(24,24,27,.88)",
          border: "1px solid rgba(255,255,255,.16)",
          color: "#f4f4f5",
          fontSize: "12px",
          fontWeight: 700,
          textDecoration: "none",
        }}
      >
        ← 遊戲收藏
      </a>
    </main>
  );
}
