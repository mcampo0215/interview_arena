// Ensures the local PostgreSQL in WSL2 is reachable before dev/test commands.
// WSL stops its distro when no process is attached, which also stops PostgreSQL. If the port is
// closed, start a hidden keep-alive process in the distro (systemd then starts PostgreSQL) and wait.
// Local development only: it never runs during `build` and changes no Windows or WSL settings.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const distro = process.env.WSL_DISTRO ?? "Ubuntu";
const url = new URL(process.env.DATABASE_URL ?? "postgresql://localhost:5432/");
const host = url.hostname || "localhost";
const port = Number(url.port || 5432);

function canConnect() {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    socket.setTimeout(1000);
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("timeout", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("error", () => resolve(false));
  });
}

if (await canConnect()) {
  console.log(`[ensure-db] PostgreSQL reachable at ${host}:${port}`);
  process.exit(0);
}

if (process.platform !== "win32" || !["localhost", "127.0.0.1"].includes(host)) {
  console.error(`[ensure-db] Cannot reach PostgreSQL at ${host}:${port}. Start it and retry.`);
  process.exit(1);
}

console.log(`[ensure-db] Starting WSL distro "${distro}" to bring PostgreSQL up...`);
const keepAlive = spawn("wsl.exe", ["-d", distro, "--exec", "sleep", "infinity"], {
  detached: true,
  stdio: "ignore",
  windowsHide: true,
});
keepAlive.unref();

for (let attempt = 0; attempt < 40; attempt += 1) {
  await new Promise((resolve) => setTimeout(resolve, 500));
  if (await canConnect()) {
    console.log(`[ensure-db] PostgreSQL reachable at ${host}:${port}`);
    process.exit(0);
  }
}

console.error(
  `[ensure-db] PostgreSQL did not come up. Check: wsl -d ${distro} -u root -e systemctl status postgresql`,
);
process.exit(1);
