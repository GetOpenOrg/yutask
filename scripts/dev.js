// 自动找空闲端口，同时注入给 Vite 和 Tauri devUrl
import net from "net";
import { spawn } from "child_process";

const port = await new Promise((resolve) => {
  const s = net.createServer();
  s.listen(0, () => {
    const p = s.address().port;
    s.close(() => resolve(p));
  });
});

console.log(`[dev] using port ${port}`);

const child = spawn(
  "pnpm",
  [
    "tauri",
    "dev",
    "--config",
    JSON.stringify({ build: { devUrl: `http://localhost:${port}` } }),
  ],
  {
    stdio: "inherit",
    env: { ...process.env, VITE_PORT: String(port) },
  }
);

child.on("exit", (code) => process.exit(code ?? 0));
