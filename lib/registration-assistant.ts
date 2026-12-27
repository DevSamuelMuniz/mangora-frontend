import { apiRequest } from "@/lib/api/client";

/**
 * Assistente de cadastro (híbrido, decisão de 27/12/2026):
 * texto e voz transcrita no navegador, foto com OCR local (Tesseract.js
 * carregado só ao tocar em foto) e IA apenas quando o servidor tem chave
 * e o OCR/parser não resolve. A resposta é rascunho para prévia editável;
 * salvar continua no formulário de cada página.
 */

export type AssistantKind =
  | "product"
  | "service"
  | "supply"
  | "customer"
  | "scheduled-order";

export type FieldSource = "parser" | "ocr" | "ai";

export interface AssistantFieldMeta {
  confidence: "high" | "medium" | "low";
  source: FieldSource;
  uncertain: boolean;
}

export interface AssistantWarning {
  code: string;
  field?: string;
}

export interface AssistantDraft {
  fields: Record<string, unknown>;
  fieldMeta: Record<string, AssistantFieldMeta>;
  warnings: AssistantWarning[];
}

export interface StructureResult {
  kind: AssistantKind;
  entries: AssistantDraft[];
  warnings: AssistantWarning[];
  ai: { enabled: boolean; used: boolean };
  usage: { limit: number; remainingToday: number; aiLimit: number; aiRemainingToday: number };
}

export interface AssistantStatus {
  aiEnabled: boolean;
  dailyLimit: number;
  aiDailyLimit: number;
}

export type AssistantFieldType = "text" | "number" | "int" | "datetime" | "select" | "items";

export interface AssistantFieldDef {
  key: string;
  type: AssistantFieldType;
  essential?: boolean;
  options?: string[];
}

const BRAZILIAN_STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS",
  "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC",
  "SP", "SE", "TO",
];

/** Campos da prévia por tipo, na ordem em que o dono confere. */
export const ASSISTANT_FIELDS: Record<AssistantKind, AssistantFieldDef[]> = {
  product: [
    { key: "name", type: "text", essential: true },
    { key: "price", type: "number", essential: true },
    { key: "category", type: "text" },
    { key: "stock", type: "int" },
    { key: "unit", type: "text" },
    { key: "unitCost", type: "number" },
    { key: "minimumStock", type: "int" },
    { key: "barcode", type: "text" },
    { key: "description", type: "text" },
  ],
  service: [
    { key: "name", type: "text", essential: true },
    { key: "price", type: "number", essential: true },
    { key: "category", type: "text" },
    { key: "durationMinutes", type: "int" },
    { key: "description", type: "text" },
  ],
  supply: [
    { key: "name", type: "text", essential: true },
    { key: "quantity", type: "number", essential: true },
    { key: "unit", type: "text" },
    { key: "unitCost", type: "number" },
    { key: "price", type: "number" },
    { key: "category", type: "text" },
    { key: "minimumStock", type: "int" },
    { key: "supplier", type: "text" },
    { key: "barcode", type: "text" },
    { key: "description", type: "text" },
  ],
  customer: [
    { key: "name", type: "text", essential: true },
    { key: "phone", type: "text", essential: true },
    { key: "type", type: "select", options: ["INDIVIDUAL", "COMPANY"] },
    { key: "email", type: "text" },
    { key: "document", type: "text" },
    { key: "street", type: "text" },
    { key: "number", type: "text" },
    { key: "district", type: "text" },
    { key: "city", type: "text" },
    { key: "state", type: "select", options: BRAZILIAN_STATES },
    { key: "postalCode", type: "text" },
    { key: "notes", type: "text" },
  ],
  "scheduled-order": [
    { key: "customerName", type: "text", essential: true },
    { key: "customerPhone", type: "text" },
    { key: "scheduledFor", type: "datetime", essential: true },
    { key: "items", type: "items", essential: true },
    { key: "fulfillment", type: "select", options: ["PICKUP", "DELIVERY"] },
    { key: "deliveryAddress", type: "text" },
    { key: "total", type: "number" },
    { key: "depositPaid", type: "number" },
    { key: "notes", type: "text" },
  ],
};

export async function fetchAssistantStatus(): Promise<AssistantStatus> {
  return apiRequest<AssistantStatus>("/registration-assistant/status");
}

export async function structureRegistration(input: {
  kind: AssistantKind;
  text?: string;
  source?: "text" | "voice" | "ocr";
  categories?: string[];
  image?: Blob;
}): Promise<StructureResult> {
  const form = new FormData();
  form.set("kind", input.kind);
  if (input.text?.trim()) form.set("text", input.text.trim());
  if (input.source) form.set("source", input.source);
  if (input.categories?.length) form.set("categories", JSON.stringify(input.categories));
  if (input.image) form.set("file", input.image, "foto.jpg");
  return apiRequest<StructureResult>("/registration-assistant/structure", {
    method: "POST",
    body: form,
  });
}

/** OCR rendeu texto aproveitável? Sem isso, foto só sobe se houver IA. */
export function isOcrTextUseful(text: string): boolean {
  const clean = text.replace(/[^\p{L}\p{N}\s.,]/gu, " ").replace(/\s+/g, " ").trim();
  if (clean.length < 10) return false;
  const words = clean.split(" ").filter((word) => word.length >= 2);
  return words.length >= 2;
}

interface TesseractGlobal {
  recognize: (
    image: Blob,
    language: string,
    options?: Record<string, unknown>,
  ) => Promise<{ data: { text: string } }>;
}

declare global {
  interface Window {
    Tesseract?: TesseractGlobal;
  }
}

const TESSERACT_CDN =
  "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";

let tesseractLoading: Promise<TesseractGlobal> | null = null;

/**
 * OCR local: a biblioteca (e o idioma português) só baixa quando o dono
 * toca em foto. A foto não sai do aparelho nesta etapa.
 */
export function loadTesseract(): Promise<TesseractGlobal> {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  tesseractLoading ??= new Promise<TesseractGlobal>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TESSERACT_CDN;
    script.async = true;
    script.onload = () =>
      window.Tesseract ? resolve(window.Tesseract) : reject(new Error("ocr_unavailable"));
    script.onerror = () => {
      tesseractLoading = null;
      reject(new Error("ocr_unavailable"));
    };
    document.head.appendChild(script);
  });
  return tesseractLoading;
}

export async function recognizePhotoText(
  file: Blob,
  language = "por",
): Promise<string> {
  const tesseract = await loadTesseract();
  const result = await tesseract.recognize(file, language);
  return result.data.text.trim();
}

/** Reduz a foto antes de enviar à IA: menor, mais rápido, menos dado. */
export async function downscaleImage(file: File, maxSide = 1600): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.type === "image/jpeg") return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    return blob ?? file;
  } catch {
    return file;
  }
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

interface SpeechResultEventLike {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}

/** Voz pelo navegador (Web Speech API); sem suporte, o botão nem aparece. */
export function speechRecognitionConstructor():
  | (new () => SpeechRecognitionLike)
  | null {
  if (typeof window === "undefined") return null;
  const candidate = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition ?? null;
}

/** Converte os valores editados da prévia (strings) para o formulário. */
export function convertPreviewValues(
  kind: AssistantKind,
  edited: Record<string, string>,
  items: { description: string; quantity: string; unitPrice: string }[],
): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const def of ASSISTANT_FIELDS[kind]) {
    if (def.type === "items") {
      const cleanItems = items
        .filter((item) => item.description.trim())
        .map((item) => ({
          description: item.description.trim(),
          quantity: parsePreviewNumber(item.quantity) ?? 1,
          ...(parsePreviewNumber(item.unitPrice) !== undefined
            ? { unitPrice: parsePreviewNumber(item.unitPrice) }
            : {}),
        }));
      if (cleanItems.length) fields.items = cleanItems;
      continue;
    }
    const raw = (edited[def.key] ?? "").trim();
    if (!raw) continue;
    if (def.type === "number" || def.type === "int") {
      const value = parsePreviewNumber(raw);
      if (value !== undefined) fields[def.key] = def.type === "int" ? Math.round(value) : value;
    } else {
      fields[def.key] = raw;
    }
  }
  return fields;
}

export function parsePreviewNumber(raw: string): number | undefined {
  const clean = raw.trim().replace(/^R\$\s*/i, "");
  if (!clean) return undefined;
  const value = Number(
    clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean,
  );
  return Number.isFinite(value) ? value : undefined;
}

export function previewValueToString(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "number") return String(value).replace(".", ",");
  return String(value);
}

function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Preenche um formulário não controlado (FormData) pelos nomes dos campos.
 * Select de categoria casa pelo texto da opção; campo sem destino ou sem
 * opção correspondente volta na lista de não aplicados para o dono conferir.
 */
export function fillUncontrolledForm(
  form: HTMLFormElement,
  fields: Record<string, unknown>,
  fieldMap: Record<string, string>,
): string[] {
  const notApplied: string[] = [];
  for (const [field, value] of Object.entries(fields)) {
    const inputName = fieldMap[field];
    if (!inputName || value === undefined || value === null || value === "") {
      if (value !== undefined && value !== null && value !== "") notApplied.push(field);
      continue;
    }
    const element = form.elements.namedItem(inputName);
    if (!element || element instanceof RadioNodeList) {
      notApplied.push(field);
      continue;
    }
    const control = element as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    if (control instanceof HTMLSelectElement) {
      const wanted = normalizeForMatch(String(value));
      const option = [...control.options].find(
        (item) =>
          normalizeForMatch(item.value) === wanted ||
          normalizeForMatch(item.textContent ?? "") === wanted,
      );
      if (!option) {
        notApplied.push(field);
        continue;
      }
      control.value = option.value;
    } else {
      control.value = String(value);
    }
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.dispatchEvent(new Event("change", { bubbles: true }));
  }
  return notApplied;
}
