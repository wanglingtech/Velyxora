#!/usr/bin/env node
// Database guard for the VELYXORA dev server.
//
// Prisma fails with the cryptic "connection timeout expired" message when
// PostgreSQL is not listening, and on Windows `localhost` is resolved twice
// (IPv6 ::1 first, then IPv4 127.0.0.1), which doubles the wait. This guard:
//   1. reads DATABASE_URL from .env without printing credentials,
//   2. checks the TCP port before Prisma tries to use it,
//   3. on Windows, starts the detected PostgreSQL service if it is stopped,
//   4. exits with an actionable message instead of a 30s timeout.
//
// Modes:
//   node .scripts/db-guard.mjs          verify (and try to start the service)
//   node .scripts/db-guard.mjs --check  verify only, never touches services

import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IS_WINDOWS = process.platform === "win32";
const CHECK_ONLY = process.argv.includes("--check");
const ATTEMPT_TIMEOUT_MS = 2500;

function readEnvValue(key) {
  const candidates = [path.join(REPO_ROOT, ".env"), path.join(REPO_ROOT, "backend", ".env")];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const content = fs.readFileSync(file, "utf8");
    for (const raw of content.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq === -1) continue;
      if (line.slice(0, eq).trim() !== key) continue;
      return line
        .slice(eq + 1)
        .trim()
        .replace(/^(['"])(.*)\1$/, "$2");
    }
  }
  return undefined;
}

function parseDatabaseUrl(value) {
  try {
    const url = new URL(value);
    return {
      protocol: url.protocol,
      host: url.hostname.replace(/^\[|\]$/g, ""),
      port: Number(url.port || 5432),
    };
  } catch {
    return null;
  }
}

function probe(host, port, timeoutMs = ATTEMPT_TIMEOUT_MS) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (ok, reason) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ ok, reason });
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false, "timeout"));
    socket.once("error", (error) => finish(false, error.code || error.message));
    socket.connect(port, host);
  });
}

function postgresServices() {
  if (!IS_WINDOWS) return [];
  try {
    const output = execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "$ErrorActionPreference='SilentlyContinue'; Get-Service -Name '*postgres*' | ForEach-Object { '{0}|{1}|{2}' -f $_.Name, $_.Status, $_.StartType }",
      ],
      { encoding: "utf8", windowsHide: true },
    );
    return output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, status, startType] = line.split("|");
        return { name, status, startType };
      });
  } catch {
    return [];
  }
}

function startService(name) {
  try {
    execFileSync(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", `Start-Service -Name '${name}' -ErrorAction Stop`],
      { encoding: "utf8", windowsHide: true, timeout: 20000 },
    );
    return true;
  } catch {
    return false;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const databaseUrl = readEnvValue("DATABASE_URL");
  if (!databaseUrl) {
    console.error("No se encontró DATABASE_URL en .env; el login no podrá funcionar.");
    return 1;
  }

  const target = parseDatabaseUrl(databaseUrl);
  if (!target || (target.protocol !== "postgresql:" && target.protocol !== "postgres:")) {
    console.error("DATABASE_URL no es una URL de PostgreSQL válida.");
    return 1;
  }

  const { host, port } = target;
  let result = await probe(host, port);

  if (!result.ok && !CHECK_ONLY) {
    const services = postgresServices();
    const stopped = services.filter((service) => service.status !== "Running");
    for (const service of stopped) {
      console.log(`[db-guard] PostgreSQL detenido (${service.name}); iniciando...`);
      if (startService(service.name)) {
        for (let i = 0; i < 8 && !result.ok; i += 1) {
          await sleep(750);
          result = await probe(host, port);
        }
      }
    }
  }

  if (result.ok) return 0;

  console.error("");
  console.error(`[db-guard] No se puede conectar a PostgreSQL en ${host}:${port} (${result.reason}).`);
  if (host === "localhost") {
    console.error("Usa 127.0.0.1 en DATABASE_URL: evita el intento IPv6 ::1 que provoca 'connection timeout expired'.");
  }
  if (IS_WINDOWS) {
    const services = postgresServices();
    if (services.length > 0) {
      console.error("Inicia el servicio (PowerShell como administrador):");
      for (const service of services) {
        console.error(`  Start-Service ${service.name}`);
      }
      console.error("Y para que arranque solo con Windows:");
      for (const service of services) {
        console.error(`  Set-Service ${service.name} -StartupType Automatic`);
      }
    } else {
      console.error("No se detectó ningún servicio PostgreSQL instalado. Instala PostgreSQL o define un DATABASE_URL remoto.");
    }
  } else {
    console.error("Inicia PostgreSQL con: sudo systemctl start postgresql");
  }
  console.error("");
  return 1;
}

process.exit(await main());
