// Media analysis/processing runs a real yt-dlp extraction (25-90s for YouTube),
// so it must outlive the generic 8s API deadline.
const MEDIA_LONG_REQUEST_TIMEOUT_MS = 130_000;

export type ProductNotice = { id:string; title:string; message:string; createdAt:string };
export interface BackendHealth {
  status: "ok" | "degraded" | "error";
  version: string;
  uptimeSeconds: number;
  services: {
    ffmpeg: boolean;
    ffprobe: boolean;
    libreOffice: boolean;
    storage: boolean;
    ytDlp: boolean;
    database: boolean;
  };
  diagnostics?: {
    ytDlpVersion: string | null;
  };
}

export interface UploadResponse {
  fileId: string;
  filename: string;
  originalName: string;
  size: number;
  mimeType: string;
  expiresInMinutes: number;
}

export interface ConversionJobResponse {
  id: string;
  toolId: string;
  status:
    | "IDLE"
    | "QUEUED"
    | "UPLOADING"
    | "ANALYZING"
    | "READY"
    | "DOWNLOADING"
    | "PROCESSING"
    | "FINALIZING"
    | "COMPLETED"
    | "FAILED"
    | "CANCELLED";
  progress: number;
  progressMessage?: string;
  output?: {
    fileId: string;
    filename: string;
    mimeType: string;
    size: number;
    downloadUrl?: string;
    duration?: number;
    width?: number;
    height?: number;
  };
  error?: string;
}

export interface WebpageSnapshot {
  html: string;
  finalUrl: string;
  title?: string;
}

export interface WebpageCapabilities {
  browserCapture: boolean;
}

export interface WebpageFullCapture {
  blob: Blob;
  pageWidth: number;
  pageHeight: number;
  scale: number;
  title?: string;
}

export interface MediaAnalysisResponse {
  url: string;
  platform: string;
  title: string;
  author: string;
  authorUrl?: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
  contentType?: string;
  embedHtml?: string;
  formats: Array<{
    formatId?: string;
    format_id?: string;
    id?: string;
    type?: "video" | "audio" | "image";
    kind?: "video" | "audio" | "image";
    container?: string;
    extension?: string;
    ext?: string;
    resolution?: string;
    qualityLabel?: string;
    formatNote?: string;
    format_note?: string;
    label?: string;
    hasVideo: boolean;
    hasAudio: boolean;
    vcodec?: string;
    acodec?: string;
    fps?: number;
    bitrate?: number;
    estimatedSize?: number;
    filesize?: number;
    filesizeApprox?: number;
    filesize_approx?: number;
    codec?: string;
    url?: string;
  }>;
  isDirectDownloadPossible: boolean;
  requiresExternalExtractor: boolean;
  notice?: string;
}

export class ApiClient {
  readonly baseUrl: string;
  private csrf = '';
  private cachedHealth: { data: BackendHealth | null; timestamp: number } = {
    data: null,
    timestamp: 0,
  };
  private inFlight = new Map<string, Promise<unknown>>();

  constructor() {
    // VITE_API_URL is the complete API base. Accepting a bare origin here keeps
    // older local environments safe while canonical configuration ends in /api.
    // Default is relative ("/api") so the browser always calls the same origin
    // the page was opened from: cookies are host-scoped, so a page on
    // 127.0.0.1 calling http://localhost:3000 would be cross-site and its
    // SameSite=Lax session cookie would never be sent.
    const envUrl = (import.meta as any).env?.VITE_API_URL || "/api";
    const normalized = envUrl ? envUrl.replace(/\/+$/, "") : "/api";
    this.baseUrl = normalized.endsWith("/api") ? normalized : `${normalized}/api`;
  }

  async stickerMedia(body: FormData) {
    const decode = (payload: { type: string; content: string }) =>
      new Blob([Uint8Array.from(atob(payload.content), character => character.charCodeAt(0))], { type: payload.type });
    const data = await this.request<{
      type: string;
      content: string;
      seconds: number;
      fps?: number;
      quality?: number;
      audio?: { type: string; content: string; seconds: number };
      audioStatus?: 'included' | 'muted' | 'none';
      audioSource?: 'video' | 'track' | 'mix' | 'none';
      muted?: { video: boolean; track: boolean };
    }>('/stickers', { method: 'POST', body }, 120000);
    return {
      blob: decode(data),
      seconds: data.seconds,
      fps: data.fps,
      quality: data.quality,
      audio: data.audio ? { blob: decode(data.audio), seconds: data.audio.seconds } : undefined,
      audioStatus: data.audioStatus,
      audioSource: data.audioSource,
      muted: data.muted,
    };
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    timeoutMs = 8000,
    csrfRetry = true,
  ): Promise<T> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        credentials: "include",
        headers: {
          ...(init.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
          ...(this.csrfToken() ? { "X-CSRF-Token": this.csrfToken() } : {}),
          ...init.headers,
        },
        signal: init.signal || controller.signal,
      });
      const text = await response.text();
      let payload: {
        success?: boolean;
        data?: T;
        error?: { code?: string; message?: string; retryAfter?: number };
      } = {};
      try {
        payload = text ? JSON.parse(text) : {};
      } catch {
        throw new Error("El backend devolvió una respuesta no válida.");
      }
      if (!response.ok || payload.success === false) {
        const friendly: Record<number, string> = {
          401: "Tu sesión terminó o necesitas iniciar sesión.", 403: "No tienes permiso para realizar esta acción.",
          404: "El recurso solicitado no existe o ya expiró.", 409: "La operación entra en conflicto con el estado actual.",
          413: "El archivo supera el tamaño permitido.", 429: "Hay demasiadas solicitudes. Espera un momento e inténtalo de nuevo.",
          500: "Ocurrió un problema en el servidor. Inténtalo de nuevo más tarde.", 503: "El servicio está temporalmente no disponible.",
        };
        if (response.status === 403 && payload.error?.code === 'CSRF_INVALID' && csrfRetry && path !== '/auth/me') {
          this.csrf = '';
          await this.request<any>('/auth/me', {}, timeoutMs, false);
          return this.request<T>(path, init, timeoutMs, false);
        }
        const message = payload.error?.code === 'CSRF_INVALID' ? 'Tu sesión de seguridad necesita actualizarse. Inténtalo nuevamente.' : payload.error?.message;
        throw new ApiError(message || friendly[response.status] || "No se pudo completar la solicitud.", response.status, payload.error?.code, payload.error?.retryAfter);
      }
      if (payload.data && typeof payload.data === 'object' && 'csrf' in payload.data) {
        this.csrf = String((payload.data as { csrf?: string }).csrf || '');
      }
      return payload.data === undefined ? (payload as T) : payload.data;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new Error(
          "Backend no disponible: la solicitud agotó el tiempo de espera.",
        );
      }
      if (error instanceof TypeError) {
        throw new Error(
          "Backend no disponible: no se pudo establecer conexión.",
        );
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private deduped<T>(key: string, factory: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;
    const request = factory().finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, request);
    return request;
  }

  /**
   * Drop an in-flight/deduped request so the next caller gets a fresh one.
   * A session-changing call (login, register, logout) must never reuse a
   * request that started before the change: the earlier /auth/me is
   * unauthenticated and would fail with 401 even though the new session is
   * already valid.
   */
  private invalidate(key: string): void {
    this.inFlight.delete(key);
  }

  private csrfToken(): string {
    return this.csrf;
  }

  auth = {
    // Login/register already return the authenticated user, so the caller does
    // not need a second /auth/me round trip. That second request is both
    // redundant and racy: a session restore started at mount can still be in
    // flight and would be reused through the dedupe map.
    register: async (email: string, password: string, displayName?: string) => {
      const data = await this.request<any>('/auth/register', { method: 'POST', body: JSON.stringify({ email, password, displayName }) });
      // NO invalidar 'auth:me' — login/register ya devuelven user autenticado.
      // Invalidar causaba race condition: /auth/me en vuelo (sin auth) devolvía 401 y pisaba user válido.
      return data.user;
    },
    login: async (email: string, password: string) => {
      const data = await this.request<any>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      // NO invalidar 'auth:me' — mismo rationale que register.
      return data.user;
    },
    me: () => this.deduped('auth:me', () => this.request<any>('/auth/me').then((result) => result.user)),
    logout: async () => {
      try { await this.request<void>('/auth/logout', { method: 'POST' }); }
      finally { this.invalidate('auth:me'); this.csrf = ''; }
    },
    account: () => this.deduped('account', () => this.request<any>('/account')),
    updates: () => this.deduped('updates', () => this.request<ProductNotice[]>('/status/updates')),
    publish: (title:string,message:string) => this.request<ProductNotice>('/admin/updates',{method:'POST',body:JSON.stringify({title,message})}),
    withdraw: (id:string) => this.request<{id:string}>(`/admin/updates/${encodeURIComponent(id)}`,{method:'PATCH',body:'{}'}),
    adminDashboard: () => this.deduped('admin:dashboard', () => this.request<any>('/admin/dashboard')),
    adminUsers: () => this.deduped('admin:users', () => this.request<any[]>('/admin/users')),
    adminComplaints: () => this.request<any[]>('/admin/complaints'),
    adminSuggestions: () => this.request<any[]>('/admin/suggestions'),
    adminShortLinkReports: () => this.request<any[]>('/admin/short-links/reports'),
    moderateShortLink: (slug: string, action: 'DISABLE' | 'ENABLE', reason: string) => this.request<any>(`/admin/short-links/${encodeURIComponent(slug)}/moderation`, { method: 'PATCH', body: JSON.stringify({ action, reason }) }),
    reviewShortLinkReport: (id: string, status: 'REVIEWED' | 'DISMISSED') => this.request<any>(`/admin/short-links/reports/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    moderateUser: (userId: string, action: string, reason: string) => this.request<any>(`/admin/users/${encodeURIComponent(userId)}/moderate`, { method: 'POST', body: JSON.stringify({ action, reason }) }),
    updateComplaint: (id: string, status: string, response: string) => this.request<any>(`/admin/complaints/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status, response }) }),
    updateSuggestion: (id: string, status: string, response: string, reaction: string) => this.request<any>(`/admin/suggestions/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status, response, reaction }) }),
    adminServiceStatus: () => this.deduped('admin:service-status', () => this.request<any>('/admin/service-status')),
    updateServiceStatus: (state: string, message: string) => this.request<any>('/admin/service-status', { method: 'PUT', body: JSON.stringify({ state, message }) }),
  };

  // Public product operational status (separate from component health).
  status = {
    get: () => this.request<{ state: string; message: string | null }>('/status'),
  };

  history = {
    list: (limit = 50) => this.request<{ items: any[]; nextCursor: string | null }>(`/history?limit=${limit}`),
    create: (item: Record<string, unknown>) => this.request<any>('/history', { method: 'POST', body: JSON.stringify(item) }),
    remove: (id: string) => this.request<void>(`/history/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  };

  feedback = {
    complaintConfig: () => this.request<any>('/feedback/complaints/config'),
    createComplaint: (data: Record<string, string>) => this.request<any>('/feedback/complaints', { method: 'POST', body: JSON.stringify(data) }),
    createSuggestion: (data: Record<string, string>) => this.request<any>('/feedback/suggestions', { method: 'POST', body: JSON.stringify(data) }),
  };

  links = {
    create: (url: string, expiresInDays: number) => this.request<{ slug: string; shortPath: string; targetUrl: string; expiresAt: string }>('/links', { method: 'POST', body: JSON.stringify({ url, expiresInDays }) }),
    resolve: (slug: string) => this.deduped(`links:resolve:${slug}`, () => this.request<{ targetUrl: string; expiresAt: string | null }>(`/links/${encodeURIComponent(slug)}`)),
    report: (slug: string, category: string, detail: string) => this.request<{ id: string; status: string }>(`/links/${encodeURIComponent(slug)}/reports`, { method: 'POST', body: JSON.stringify({ category, detail }) }),
  };

  probeMedia(fileId: string) {
    return this.request<{ format: string; duration?: number; bitRate?: number; streams: Array<{ codecType?: string; codecName?: string; width?: number; height?: number; sampleRate?: number; channels?: number; bitRate?: number; avg_frame_rate?: string; r_frame_rate?: string }> }>('/tools/probe', { method: 'POST', body: JSON.stringify({ fileId }) }, 30000);
  }

  /**
   * Safe health check with short timeout to prevent blocking UI
   */
  async checkHealth(force = false): Promise<BackendHealth | null> {
    const now = Date.now();
    if (
      !force &&
      this.cachedHealth.data &&
      now - this.cachedHealth.timestamp < 10000
    ) {
      return this.cachedHealth.data;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const res = await fetch(`${this.baseUrl}/health`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        this.cachedHealth = { data: null, timestamp: now };
        return null;
      }

      const data = (await res.json()) as BackendHealth;
      if (!data?.services || typeof data.services.database !== 'boolean') return null;
      this.cachedHealth = { data, timestamp: now };
      return data;
    } catch {
      this.cachedHealth = { data: null, timestamp: now };
      return null;
    }
  }

  async isBackendAvailable(): Promise<boolean> {
    const health = await this.checkHealth();
    return health !== null && health.status === "ok";
  }

  /**
   * Uploads a file to backend temp storage with progress support
   */
  async uploadFile(
    file: File,
    toolId: string,
    onProgress?: (percent: number) => void,
  ): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append("file", file);

    const xhr = new XMLHttpRequest();

    return new Promise((resolve, reject) => {
      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable && onProgress) {
          const percent = Math.round((e.loaded / e.total) * 100);
          onProgress(percent);
        }
      });

      xhr.addEventListener("load", () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const json = JSON.parse(xhr.responseText);
            if (json.success && json.data) {
              resolve(json.data);
            } else {
              reject(new Error(json.error?.message || "Upload failed"));
            }
          } catch {
            reject(new Error("Invalid JSON response from server"));
          }
        } else {
          try {
            const json = JSON.parse(xhr.responseText);
            reject(
              new Error(
                json.error?.message ||
                  `Upload failed with status ${xhr.status}`,
              ),
            );
          } catch {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        }
      });

      xhr.addEventListener("error", () =>
        reject(new Error("Network error during file upload")),
      );
      xhr.addEventListener("abort", () =>
        reject(new Error("File upload was cancelled")),
      );

      xhr.open("POST", `${this.baseUrl}/uploads?toolId=${encodeURIComponent(toolId)}`);
      xhr.withCredentials = true;
      const csrf = this.csrfToken();
      if (csrf) xhr.setRequestHeader('X-CSRF-Token', csrf);
      xhr.send(formData);
    });
  }

  /**
   * Requests a server-side conversion job
   */
  async startConversion(params: {
    fileId: string;
    toolId: string;
    targetFormat: string;
    options?: Record<string, any>;
  }): Promise<ConversionJobResponse> {
    return this.request<ConversionJobResponse>("/conversions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
  }

  /**
   * Polls job status
   */
  async getJobStatus(jobId: string): Promise<ConversionJobResponse> {
    return this.request<ConversionJobResponse>(
      `/jobs/${encodeURIComponent(jobId)}`,
    );
  }

  /**
   * Cancels a job
   */
  async cancelJob(jobId: string): Promise<void> {
    await this.request<unknown>(`/conversions/${encodeURIComponent(jobId)}`, {
      method: "DELETE",
    });
  }

  /**
   * Safe media URL analysis.
   *
   * yt-dlp metadata extraction is slow on purpose-built environments (YouTube
   * with the Node JS runtime takes 25-90s), so this request needs its own
   * deadline. The generic 8s API timeout used to abort the browser request
   * while the server was still working, which looked like "nothing happens".
   */
  async analyzeMediaUrl(url: string): Promise<MediaAnalysisResponse> {
    return this.request<MediaAnalysisResponse>("/media/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    }, MEDIA_LONG_REQUEST_TIMEOUT_MS);
  }

  async startMediaDownload(params: { url: string; formatId: string; container: string; type: "video" | "audio" | "image"; title: string }): Promise<ConversionJobResponse> {
    return this.request<ConversionJobResponse>("/media/process", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    }, MEDIA_LONG_REQUEST_TIMEOUT_MS);
  }

  async fetchWebpageSnapshot(url: string): Promise<WebpageSnapshot> {
    return this.request<WebpageSnapshot>("/webpage/snapshot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    }, MEDIA_LONG_REQUEST_TIMEOUT_MS);
  }

  async webpageCapabilities(): Promise<WebpageCapabilities> {
    return this.request<WebpageCapabilities>("/webpage/capabilities", { method: "GET" }, 15_000);
  }

  /**
   * Renders the page with the optional headless browser on the server and
   * returns a full-page PNG. The UI slices it into screens locally so it can
   * reuse previews, blank detection, ZIP and PDF exports.
   */
  async captureWebpagePage(
    params: { url: string; width: number; scale: number },
    csrfRetry = true,
  ): Promise<WebpageFullCapture> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90_000);
    try {
      const csrf = this.csrfToken();
      const response = await fetch(`${this.baseUrl}/webpage/capture`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(csrf ? { "X-CSRF-Token": csrf } : {}),
        },
        body: JSON.stringify(params),
        signal: controller.signal,
      });

      if (!response.ok) {
        let code: string | undefined;
        let message: string | undefined;
        try {
          const payload = await response.json();
          code = payload?.error?.code;
          message = payload?.error?.message;
        } catch {
          // Non-JSON error bodies are mapped to a generic message below.
        }
        if (response.status === 403 && code === "CSRF_INVALID" && csrfRetry) {
          this.csrf = "";
          await this.request("/auth/me", {}, 15_000, false);
          return this.captureWebpagePage(params, false);
        }
        throw new ApiError(
          message || "No se pudo capturar la página completa.",
          response.status,
          code,
        );
      }

      const blob = await response.blob();
      if (!blob.size) throw new ApiError("La captura llegó vacía.", 502, "EMPTY_CAPTURE");
      const headerNumber = (name: string, fallback: number): number => {
        const value = Number(response.headers.get(name));
        return Number.isFinite(value) && value > 0 ? value : fallback;
      };
      const encodedTitle = response.headers.get("x-page-title");
      return {
        blob,
        pageWidth: headerNumber("x-page-width", params.width),
        pageHeight: headerNumber("x-page-height", 900),
        scale: headerNumber("x-page-scale", params.scale),
        title: encodedTitle ? decodeURIComponent(encodedTitle) : undefined,
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new ApiError(
          "La página tardó demasiado en capturarse. Prueba con otra URL.",
          504,
          "CAPTURE_TIMEOUT",
        );
      }
      if (error instanceof TypeError) {
        throw new ApiError(
          "Backend no disponible: no se pudo iniciar la captura.",
          503,
          "BACKEND_UNAVAILABLE",
        );
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  /** Loads an image referenced by a snapshot through the backend to avoid CORS. */
  async fetchWebpageAsset(url: string): Promise<Blob> {
    let response: Response;
    try {
      response = await fetch(
        `${this.baseUrl}/webpage/asset?url=${encodeURIComponent(url)}`,
        { credentials: "include" },
      );
    } catch {
      throw new Error("No se pudo cargar una imagen de la página.");
    }
    if (!response.ok) throw new Error(`No se pudo cargar una imagen de la página (HTTP ${response.status}).`);
    return response.blob();
  }

  async downloadFile(fileId: string): Promise<{ blob: Blob; filename: string; contentType: string }> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/download/${encodeURIComponent(fileId)}`, { credentials: 'include' });
    } catch {
      throw new Error("Backend no disponible: no se pudo establecer conexión.");
    }
    const contentType = response.headers.get("content-type") || "application/octet-stream";
    if (!response.ok) {
      let message = `DOWNLOAD_FAILED: HTTP ${response.status}.`;
      if (contentType.includes("application/json")) {
        const payload = await response.json().catch(() => null);
        message = payload?.error?.message || message;
      }
      throw new Error(message);
    }
    if (contentType.includes("application/json")) {
      throw new Error("DOWNLOAD_FAILED: el backend devolvió JSON en lugar de un archivo.");
    }
    const disposition = response.headers.get("content-disposition") || "";
    const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    const quoted = disposition.match(/filename="([^"]+)"/i)?.[1];
    const filename = encoded ? decodeURIComponent(encoded) : quoted || `download-${fileId}`;
    const blob = await response.blob();
    if (!blob.size) throw new Error("DOWNLOAD_FAILED: el archivo descargado está vacío.");
    return { blob, filename, contentType };
  }
}

export const apiClient = new ApiClient();

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string, public retryAfter?: number) {
    super(message);
    this.name = 'ApiError';
  }
}
