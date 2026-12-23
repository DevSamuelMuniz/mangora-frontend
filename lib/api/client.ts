// Browser requests stay on the frontend origin. The server-side proxy forwards
// them to the API and makes the HttpOnly session cookie visible to Next.js.
const API_URL = "/api/backend";
import { getUnitScope, getScopeGeneration, isScopeTransitioning, scopeHeaders, notifyContextChanged } from "@/lib/auth/unit-scope";
import { billingBlocksOfflineUse, updateBillingAccess } from "@/lib/billing/access";
import { isSensitivePath, requiresOnlineOperationAuthorization } from "@/lib/offline/security-policy";

const OFFLINE_MESSAGE = "Sem conexão. Registramos a alteração e vamos sincronizá-la quando a conexão voltar.";
const CANCELLED_BY_USER = "Operação cancelada: a senha não foi informada.";
/** Tentativas de senha antes de desistir (senha errada volta a abrir o modal). */
const MAXIMUM_PASSWORD_ATTEMPTS = 3;

type ApiErrorPayload = {
  credentialType?: "password" | "pin";
  message?: string | string[];
  code?: string;
};

let pendingOperationPassword: string | null = null;

export function rememberOperationPassword(password: string) {
  pendingOperationPassword = password;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterSeconds?: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Headers da requisição. Corpo FormData (upload) não leva Content-Type
 * manual: o navegador define multipart/form-data com o boundary correto.
 */
function requestHeaders(init: RequestInit | undefined, extra?: Record<string, string>) {
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  return {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),

    ...init?.headers,
    ...extra,
  };
}

/** Authorized file downloads also carry the selected store, without JSON/offline caching. */
export async function scopedDownload(path:string) {
  const scope=getUnitScope(), generation=getScopeGeneration();
  if (!scope || isScopeTransitioning()) throw new ApiError("Selecione uma loja antes de exportar.",409);
  const response=await fetch(API_URL+path,{credentials:"include",cache:"no-store",headers:scopeHeaders(scope)});
  const ensureCurrent=()=>{if(generation!==getScopeGeneration()) throw new ApiError("A loja foi alterada.",409);};
  ensureCurrent();
  if (!response.ok) {
    const payload=await response.json().catch(()=>({})) as ApiErrorPayload;
    if(response.status===409&&payload.code==="UNIT_SCOPE_MISMATCH"){notifyContextChanged();window.location.reload();}
    throw new ApiError(describeError(response.status,Array.isArray(payload.message)?payload.message.join(" "):payload.message),response.status);
  }
  const blob=await response.blob();
  ensureCurrent();
  return {blob,headers:response.headers};
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const scope = getUnitScope();
  const generation = getScopeGeneration();
  if (isScopeTransitioning() && path !== "/auth/switch-company") throw new ApiError("A loja esta sendo alterada.",409,undefined,"UNIT_SCOPE_MISMATCH");
  const checkScope = () => {
    if (scope && generation !== getScopeGeneration()) throw new ApiError("A loja foi alterada.",409,undefined,"UNIT_SCOPE_MISMATCH");
  };
  const method = (init?.method ?? "GET").toUpperCase();
  const isRead = method === "GET" || method === "HEAD";
  const operationPassword = !isRead ? pendingOperationPassword : null;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      cache: "no-store",
      headers: requestHeaders(
        init,
        { ...scopeHeaders(scope), ...(operationPassword ? { "x-operation-password": operationPassword } : {}) },
      ),
    });
    if (operationPassword) pendingOperationPassword = null;
  } catch {
    checkScope();
    if (!isRead && requiresOnlineOperationAuthorization(path)) {
      throw new ApiError("Para alterar produtos ou estoque, conecte-se e confirme a senha de operação. Tente novamente quando a conexão voltar.", 0);
    }
    // A known billing cutoff must not turn a rejected sale into offline work.
    if (!isSensitivePath(path) && billingBlocksOfflineUse()) {
      throw new ApiError("A assinatura venceu. Conecte-se e regularize o pagamento para continuar.", 403);
    }
    // Sem conexão: leituras usam o cache offline; mutações entram na fila de sync.
    // Upload (FormData) nunca entra na fila: o arquivo não é serializável nela.
    if (!scope || isSensitivePath(path) || (typeof FormData !== "undefined" && init?.body instanceof FormData) || typeof window === "undefined" || typeof indexedDB === "undefined") {
      throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.", 0);
    }
    if (isRead) {
      const { cacheRead } = await import("@/lib/offline/engine");
      const cached = await cacheRead(path, scope);
      checkScope(); if (cached !== undefined) return cached as T;
    } else {
      const { enqueueMutation } = await import("@/lib/offline/engine");
      await enqueueMutation(method, path, typeof init?.body === "string" ? init.body : undefined, scope);
      throw new ApiError(OFFLINE_MESSAGE, 0);
    }
    throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.", 0);
  }

  checkScope();
  if (!response.ok) {
    let payload = (await response.json().catch(() => ({}))) as ApiErrorPayload;
    if (response.status === 428 && payload.code === "OPERATION_PASSWORD_REQUIRED" && typeof window !== "undefined") {
      // Modal controlado (nunca `window.prompt`): abre com a mensagem do servidor
      // e, se a senha estiver errada, volta a abrir mostrando o motivo.
      const { requestOperationPassword } = await import("@/lib/security/operation-password");
      let previousError: string | null = null;
      for (let attempt = 0; attempt < MAXIMUM_PASSWORD_ATTEMPTS; attempt++) {
        const message = Array.isArray(payload.message) ? payload.message.join(" ") : payload.message;
        const password = await requestOperationPassword({ message: message || "", action: null, error: previousError, credentialType: payload.credentialType });
        checkScope(); if (password === null) throw new ApiError(CANCELLED_BY_USER, 428);
        response = await fetch(`${API_URL}${path}`, {
          ...init,
          credentials: "include",
      cache: "no-store",
          headers: {
            ...requestHeaders(init,scopeHeaders(scope)),
            "x-operation-password": password,
          },
        });
        checkScope();
        if (response.ok) {
          if (response.status === 204) return undefined as T;
          return await response.json() as T;
        }
        payload = (await response.json().catch(() => ({}))) as ApiErrorPayload;
        if (response.status !== 428 || payload.code !== "OPERATION_PASSWORD_REQUIRED") break;
        previousError = (Array.isArray(payload.message) ? payload.message.join(" ") : payload.message) ?? null;
      }
    }
    if (response.status === 403 && payload.code === "SUBSCRIPTION_PAYMENT_REQUIRED" && typeof window !== "undefined") {
      updateBillingAccess({ blocked: true });
      window.dispatchEvent(new Event("mangora:subscription-payment-required"));
    }
    if (response.status === 403 && payload.code === "PLAN_LIMIT_EXCEEDED" && typeof window !== "undefined") {
      // Recurso acima do limite do plano atual (ex.: 7 dias grátis encerrados
      // sem assinatura): o modal global explica e oferece o upgrade.
      const detail = Array.isArray(payload.message) ? payload.message.join(" ") : payload.message;
      window.dispatchEvent(new CustomEvent("mangora:plan-limit-exceeded", { detail }));
    }
    if (response.status === 409 && payload.code === "UNIT_SCOPE_MISMATCH" && scope && typeof window !== "undefined") {
      notifyContextChanged();
      window.location.reload();
    }
    const raw = Array.isArray(payload.message) ? payload.message.join(" ") : payload.message;
    const wait = Number(response.headers.get("Retry-After"));
    const retryAfterSeconds = Number.isFinite(wait) && wait > 0 ? Math.ceil(wait) : undefined;
    const count = retryAfterSeconds && retryAfterSeconds >= 60 ? Math.ceil(retryAfterSeconds / 60) : retryAfterSeconds;
    const unit = retryAfterSeconds && retryAfterSeconds >= 60 ? (count === 1 ? "minuto" : "minutos") : (count === 1 ? "segundo" : "segundos");
    const message = response.status === 429 && retryAfterSeconds
      ? `Muitas tentativas. Aguarde ${count} ${unit} antes de tentar novamente.`
      : payload.code === "PLAN_LIMIT_EXCEEDED"
        ? raw || "Este recurso está acima do limite do seu plano atual. Faça upgrade para voltar a usá-lo — nenhum dado foi apagado."
        : describeError(response.status, raw);
    throw new ApiError(message, response.status, retryAfterSeconds, payload.code);
  }

  if (response.status === 204) return undefined as T;
  const data = (await response.json()) as T;
  checkScope();
  if (scope && typeof window !== "undefined" && isRead && !isSensitivePath(path)) {
    const { cacheWrite } = await import("@/lib/offline/engine");
    void cacheWrite(path, data, scope);
  }
  checkScope();
  return data;
}

/** Converte status HTTP + mensagem crua em uma mensagem amigável e acionável. */
function describeError(status: number, raw?: string): string {
  if (raw) return raw;
  switch (status) {
    case 400:
      return "Os dados enviados são inválidos. Confira os campos e tente novamente.";
    case 401:
      return "Sua sessão expirou ou você não tem permissão. Faça login novamente.";
    case 402:
      return "Seu período gratuito terminou. Assine um plano para continuar usando a Mangora.";
    case 403:
      return "Você não tem permissão para realizar esta ação.";
    case 404:
      return "O recurso solicitado não foi encontrado.";
    case 409:
      return "Esta operação conflita com o estado atual dos dados.";
    case 422:
      return "Não foi possível processar os dados enviados.";
    case 429:
      return "Muitas tentativas. Aguarde alguns instantes e tente novamente.";
    default:
      return status >= 500
        ? "Erro interno do servidor. Tente novamente em instantes."
        : `Não foi possível concluir a operação (HTTP ${status}).`;
  }
}
