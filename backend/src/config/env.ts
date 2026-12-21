import path from "path";
import dotenv from "dotenv";
import type { CookieOptions } from "express";

dotenv.config();

const backendRoot =
  path.basename(process.cwd()).toLowerCase() === "backend"
    ? process.cwd()
    : path.resolve(process.cwd(), "backend");

const resolveBackendPath = (
  configuredPath: string | undefined,
  fallback: string,
): string => {
  if (!configuredPath) return path.resolve(backendRoot, fallback);
  // Explicit relative paths in .env are resolved from the working directory
  // (e.g. "backend/storage" from the repo root). Fallbacks without a value are
  // resolved from backendRoot so both root and backend launches work.
  return path.isAbsolute(configuredPath)
    ? path.normalize(configuredPath)
    : path.resolve(process.cwd(), configuredPath);
};

export type SessionCookieSameSite = Extract<CookieOptions["sameSite"], "lax" | "none">;

export const resolveSessionCookieSameSite = (
  value: string | undefined,
  nodeEnv: string,
): SessionCookieSameSite => {
  const configured = value?.trim().toLowerCase();
  if (configured === "lax" || configured === "none") return configured;
  if (configured) throw new Error("SESSION_COOKIE_SAME_SITE debe ser 'lax' o 'none'.");
  return nodeEnv === "production" ? "none" : "lax";
};

const nodeEnv = process.env.NODE_ENV || "development";

export const parseBooleanFlag = (value: string | undefined): boolean =>
  value?.trim().toLowerCase() === "true";

const unverifiedYouTubeDevMode = parseBooleanFlag(process.env.YOUTUBE_ALLOW_UNVERIFIED_DEV);
if (nodeEnv === "production" && unverifiedYouTubeDevMode) {
  throw new Error("YOUTUBE_ALLOW_UNVERIFIED_DEV no está permitido en producción.");
}

const parseBoundedMegabytes = (name: string, value: string | undefined, fallback: number): number => {
  const megabytes = value === undefined || value.trim() === "" ? fallback : Number(value);
  if (!Number.isFinite(megabytes) || megabytes < 1 || megabytes > 16_384) {
    throw new Error(`${name} debe ser un número entre 1 y 16384.`);
  }
  return megabytes * 1024 * 1024;
};

export const ENV = {
  NODE_ENV: nodeEnv,
  PORT: Number(process.env.PORT) || 3000,
  CORS_ORIGINS: (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean),
  MAX_UPLOAD_SIZE_BYTES: parseBoundedMegabytes("MAX_UPLOAD_SIZE_MB", process.env.MAX_UPLOAD_SIZE_MB, 100),
  LOCAL_ADMIN_MAX_UPLOAD_SIZE_BYTES: parseBoundedMegabytes(
    "LOCAL_ADMIN_MAX_UPLOAD_SIZE_MB",
    process.env.LOCAL_ADMIN_MAX_UPLOAD_SIZE_MB,
    1024,
  ),
  STORAGE_DIR: resolveBackendPath(process.env.STORAGE_DIR, "storage"),
  TEMP_DIR: resolveBackendPath(process.env.TEMP_DIR, "temp"),
  TEMP_FILE_TTL_MS: Number(process.env.TEMP_FILE_TTL_MINUTES || 30) * 60 * 1000, // 30 minutes
  FFMPEG_PATH: process.env.FFMPEG_PATH || "ffmpeg",
  FFPROBE_PATH: process.env.FFPROBE_PATH || "ffprobe",
  FFMPEG_TIMEOUT_MS: Number(process.env.FFMPEG_TIMEOUT_MS || 10 * 60 * 1000),
  YT_DLP_PATH: process.env.YT_DLP_PATH || "yt-dlp",
  YT_DLP_TIMEOUT_MS: Number(process.env.YT_DLP_TIMEOUT_MS || 10 * 60 * 1000),
  // YouTube metadata extraction with the Node JS runtime can take 30-60s on
  // cold starts (outliers above 90s were observed); the old hard-coded 30s cap
  // aborted valid analyses.
  YT_DLP_ANALYZE_TIMEOUT_MS: Number(process.env.YT_DLP_ANALYZE_TIMEOUT_MS || 120 * 1000),
  // Optional Netscape-format cookies file for platforms that require a session
  // (Reddit, Vimeo, Instagram, Facebook). Empty disables it.
  YT_DLP_COOKIES_FILE: process.env.YT_DLP_COOKIES_FILE || "",
  YOUTUBE_PO_TOKEN_PROVIDER_URL: process.env.YOUTUBE_PO_TOKEN_PROVIDER_URL || "",
  // Local-only escape hatch: let YouTube run without the PO token provider in
  // development. Rejected outright when NODE_ENV=production.
  YOUTUBE_ALLOW_UNVERIFIED_DEV: unverifiedYouTubeDevMode,
  YOUTUBE_DIAGNOSTICS_ENABLED: parseBooleanFlag(process.env.YOUTUBE_DIAGNOSTICS_ENABLED),
  MEDIA_STAGING_DIAGNOSTICS: process.env.MEDIA_STAGING_DIAGNOSTICS === "true",
  LIBREOFFICE_PATH: process.env.LIBREOFFICE_PATH || "soffice",
  LIBREOFFICE_TIMEOUT_MS: Number(process.env.LIBREOFFICE_TIMEOUT_MS || 10 * 60 * 1000),
  // Optional full-page capture engine. Empty means auto-detect Chrome/Chromium.
  CAPTURE_BROWSER_PATH: process.env.CAPTURE_BROWSER_PATH || "",
  CAPTURE_BROWSER_NO_SANDBOX: parseBooleanFlag(process.env.CAPTURE_BROWSER_NO_SANDBOX),
  RATE_LIMIT_WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: 1000,
  TRUST_PROXY: process.env.TRUST_PROXY === "true" ? 1 : false,
  SESSION_COOKIE_SAME_SITE: resolveSessionCookieSameSite(
    process.env.SESSION_COOKIE_SAME_SITE,
    nodeEnv,
  ),
};
