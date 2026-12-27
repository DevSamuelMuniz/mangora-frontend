"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Camera,
  Check,
  LoaderCircle,
  Mic,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";

import { useT } from "@/i18n/provider";
import {
  ASSISTANT_FIELDS,
  convertPreviewValues,
  downscaleImage,
  fetchAssistantStatus,
  isOcrTextUseful,
  previewValueToString,
  recognizePhotoText,
  speechRecognitionConstructor,
  structureRegistration,
  type AssistantDraft,
  type AssistantKind,
  type AssistantWarning,
  type SpeechRecognitionLike,
  type StructureResult,
} from "@/lib/registration-assistant";

type ItemEdit = { description: string; quantity: string; unitPrice: string };

const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-100";

/**
 * Assistente de cadastro reutilizável: recolhido até tocar, recebe texto,
 * voz (Web Speech API, quando o navegador suporta) ou foto (OCR local;
 * imagem só sobe se o OCR não resolver e houver IA ligada, com aviso).
 * A prévia é editável, campo incerto vem com selo "confira" e confirmar
 * só preenche o formulário da página — salvar continua no fluxo atual.
 */
export default function RegistrationAssistant({
  kind,
  categories,
  onApply,
}: {
  kind: AssistantKind;
  categories?: string[];
  /** Preenche o formulário; devolve os campos que não conseguiu aplicar. */
  onApply: (fields: Record<string, unknown>) => string[];
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"ocr" | "structure" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<StructureResult | null>(null);
  const [selected, setSelected] = useState(0);
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [items, setItems] = useState<ItemEdit[]>([]);
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const [listening, setListening] = useState(false);
  const speechSupported = useSyncExternalStore(
    () => () => undefined,
    () => Boolean(speechRecognitionConstructor()),
    () => false,
  );
  const photoInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => () => recognitionRef.current?.stop(), []);

  useEffect(() => {
    if (!open || aiEnabled !== null) return;
    fetchAssistantStatus()
      .then((status) => setAiEnabled(status.aiEnabled))
      .catch(() => setAiEnabled(false));
  }, [open, aiEnabled]);

  function loadEntry(draft: AssistantDraft) {
    const values: Record<string, string> = {};
    for (const def of ASSISTANT_FIELDS[kind]) {
      if (def.type !== "items") values[def.key] = previewValueToString(draft.fields[def.key], def.money);
    }
    setEdited(values);
    const rawItems = Array.isArray(draft.fields.items)
      ? (draft.fields.items as Record<string, unknown>[])
      : [];
    setItems(
      rawItems.map((item) => ({
        description: previewValueToString(item.description),
        quantity: previewValueToString(item.quantity ?? 1),
        unitPrice: previewValueToString(item.unitPrice, true),
      })),
    );
  }

  function showResult(next: StructureResult) {
    setResult(next);
    setSelected(0);
    if (next.entries[0]) loadEntry(next.entries[0]);
  }

  async function runStructure(input: {
    text?: string;
    source?: "text" | "voice" | "ocr";
    image?: Blob;
  }) {
    setBusy("structure");
    setError("");
    setNotice("");
    try {
      const next = await structureRegistration({
        kind,
        categories,
        ...input,
      });
      showResult(next);
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : t("registrationAssistant.error"));
    } finally {
      setBusy(null);
    }
  }

  async function handlePhoto(file: File) {
    setError("");
    setNotice("");
    setPendingPhoto(null);
    setBusy("ocr");
    let ocrText = "";
    try {
      ocrText = await recognizePhotoText(file);
    } catch {
      setBusy(null);
      if (aiEnabled) {
        setPendingPhoto(file);
        setNotice(t("registrationAssistant.aiPhotoNotice"));
      } else {
        setError(t("registrationAssistant.ocrFailed"));
      }
      return;
    }
    setBusy(null);
    if (isOcrTextUseful(ocrText)) {
      setText(ocrText);
      await runStructure({ text: ocrText, source: "ocr" });
      return;
    }
    if (ocrText) setText(ocrText);
    if (aiEnabled) {
      setPendingPhoto(file);
      setNotice(t("registrationAssistant.aiPhotoNotice"));
    } else {
      setNotice(t("registrationAssistant.noAiPhoto"));
    }
  }

  async function sendPhotoToAi() {
    if (!pendingPhoto) return;
    const image = await downscaleImage(pendingPhoto);
    setPendingPhoto(null);
    await runStructure({ text: text || undefined, source: "ocr", image });
  }

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Recognition = speechRecognitionConstructor();
    if (!Recognition) return;
    const recognition = new Recognition();
    recognition.lang = "pt-BR";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let transcript = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        transcript += event.results[index][0].transcript;
      }
      if (transcript) {
        setText((current) => (current ? `${current.replace(/\s+$/, "")} ${transcript}` : transcript));
      }
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }

  function apply() {
    const fields = convertPreviewValues(kind, edited, items);
    const notApplied = onApply(fields);
    setResult(null);
    setOpen(false);
    setNotice(
      notApplied.length
        ? t("registrationAssistant.notApplied", {
            fields: notApplied
              .map((field) => t(`registrationAssistant.fields.${field}`))
              .join(", "),
          })
        : t("registrationAssistant.applied"),
    );
  }

  function warningText(warning: AssistantWarning): string {
    const key = `registrationAssistant.warnings.${warning.code}`;
    const fieldLabel = warning.field
      ? t(`registrationAssistant.fields.${warning.field}`)
      : "";
    const unit = edited.unit || "";
    const message = t(key, { field: fieldLabel, unit });
    return message === key ? warning.code : message;
  }

  const draft = result?.entries[selected];
  const warnings = [
    ...(result?.warnings ?? []),
    ...(draft?.warnings ?? []),
  ].filter(
    (warning, index, all) =>
      all.findIndex((item) => item.code === warning.code && item.field === warning.field) === index,
  );

  if (!open) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-11 items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 text-sm font-bold text-orange-700 transition hover:bg-orange-100"
        >
          <Sparkles className="size-4" />
          {t("registrationAssistant.button")}
        </button>
        {notice && (
          <p role="status" className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Check className="size-3.5" />
            {notice}
          </p>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label={t("registrationAssistant.title")}
      className="rounded-2xl border border-orange-200 bg-orange-50/60 p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-black text-slate-950">
            <Sparkles className="size-4 text-orange-600" />
            {t("registrationAssistant.title")}
          </h2>
          <p className="mt-1 text-[11px] leading-4 text-slate-500">
            {t("registrationAssistant.hint")}
          </p>
        </div>
        <button
          type="button"
          aria-label={t("registrationAssistant.cancel")}
          onClick={() => {
            setOpen(false);
            setResult(null);
            setPendingPhoto(null);
          }}
          className="rounded-lg p-2 text-slate-500 hover:bg-white"
        >
          <X className="size-4" />
        </button>
      </div>

      {!result && (
        <div className="mt-4 space-y-3">
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={3}
            placeholder={t(`registrationAssistant.placeholder.${kind}`)}
            aria-label={t("registrationAssistant.title")}
            className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
          />
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label={t("registrationAssistant.photo")}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void handlePhoto(file);
            }}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy !== null || !text.trim()}
              onClick={() => void runStructure({ text })}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 px-4 text-sm font-bold text-white shadow-lg shadow-orange-200 transition disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none sm:px-6"
            >
              {busy === "structure" ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              {busy === "structure"
                ? t("registrationAssistant.structuring")
                : t("registrationAssistant.structure")}
            </button>
            {speechSupported && (
              <button
                type="button"
                onClick={toggleListening}
                aria-pressed={listening}
                className={`flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-bold transition ${
                  listening
                    ? "border-red-200 bg-red-50 text-red-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {listening ? <Square className="size-4" /> : <Mic className="size-4" />}
                {listening
                  ? t("registrationAssistant.listening")
                  : t("registrationAssistant.speak")}
              </button>
            )}
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => photoInputRef.current?.click()}
              className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              {busy === "ocr" ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Camera className="size-4" />
              )}
              {busy === "ocr"
                ? t("registrationAssistant.ocrRunning")
                : t("registrationAssistant.photo")}
            </button>
          </div>
          {pendingPhoto && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
              <p className="text-xs font-semibold text-amber-800">{notice}</p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void sendPhotoToAi()}
                  className="flex h-10 items-center rounded-xl bg-orange-600 px-4 text-xs font-bold text-white disabled:opacity-60"
                >
                  {t("registrationAssistant.sendPhotoToAi")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingPhoto(null);
                    setNotice("");
                  }}
                  className="flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600"
                >
                  {t("registrationAssistant.cancel")}
                </button>
              </div>
            </div>
          )}
          {!pendingPhoto && notice && (
            <p role="status" className="text-xs font-semibold text-amber-700">{notice}</p>
          )}
        </div>
      )}

      {result && draft && (
        <div className="mt-4">
          <h3 className="text-sm font-black text-slate-950">
            {t("registrationAssistant.previewTitle")}
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {t("registrationAssistant.previewHint")}
          </p>

          {result.entries.length > 1 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-slate-500">
                {t("registrationAssistant.entryOf", {
                  current: selected + 1,
                  total: result.entries.length,
                })}
              </span>
              {result.entries.map((entry, index) => (
                <button
                  key={index}
                  type="button"
                  aria-pressed={index === selected}
                  onClick={() => {
                    setSelected(index);
                    loadEntry(entry);
                  }}
                  className={`h-9 max-w-44 truncate rounded-xl px-3 text-xs font-bold ${
                    index === selected
                      ? "bg-orange-600 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {previewValueToString(entry.fields.name ?? entry.fields.customerName) ||
                    `#${index + 1}`}
                </button>
              ))}
            </div>
          )}

          {warnings.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
              {warnings.map((warning) => (
                <li
                  key={`${warning.code}-${warning.field ?? ""}`}
                  className="text-[11px] font-semibold text-amber-800"
                >
                  {warningText(warning)}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {ASSISTANT_FIELDS[kind]
              .filter((def) => def.type !== "items")
              .map((def) => {
                const meta = draft.fieldMeta[def.key];
                const missing = def.essential && !edited[def.key]?.trim();
                return (
                  <label key={def.key} className={def.key === "name" || def.key === "customerName" ? "sm:col-span-2" : ""}>
                    <span className="mb-1.5 flex items-center gap-2 text-xs font-bold text-slate-700">
                      {t(`registrationAssistant.fields.${def.key}`)}
                      {meta?.uncertain && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-amber-800">
                          {t("registrationAssistant.check")}
                        </span>
                      )}
                      {meta && (
                        <span className="text-[10px] font-semibold text-slate-400">
                          {t(`registrationAssistant.source.${meta.source}`)}
                        </span>
                      )}
                    </span>
                    {def.type === "select" ? (
                      <select
                        value={edited[def.key] ?? ""}
                        onChange={(event) =>
                          setEdited((current) => ({ ...current, [def.key]: event.target.value }))
                        }
                        className={`${inputClass} ${missing ? "border-red-300 ring-4 ring-red-100" : ""}`}
                      >
                        <option value="">—</option>
                        {(def.options ?? []).map((option) => (
                          <option key={option} value={option}>
                            {def.key === "fulfillment"
                              ? t(`registrationAssistant.fulfillment.${option}`)
                              : def.key === "type"
                                ? t(`registrationAssistant.customerType.${option}`)
                                : option}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={def.type === "datetime" ? "datetime-local" : "text"}
                        inputMode={def.type === "number" || def.type === "int" ? "decimal" : undefined}
                        value={edited[def.key] ?? ""}
                        onChange={(event) =>
                          setEdited((current) => ({ ...current, [def.key]: event.target.value }))
                        }
                        className={`${inputClass} ${missing ? "border-red-300 ring-4 ring-red-100" : ""} ${meta?.uncertain ? "border-amber-300" : ""}`}
                      />
                    )}
                  </label>
                );
              })}
          </div>

          {ASSISTANT_FIELDS[kind].some((def) => def.type === "items") && (
            <div className="mt-3 space-y-2">
              <p className="flex items-center gap-2 text-xs font-bold text-slate-700">
                {t("registrationAssistant.fields.items")}
                {draft.fieldMeta.items?.uncertain && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-amber-800">
                    {t("registrationAssistant.check")}
                  </span>
                )}
              </p>
              {items.map((item, index) => (
                <div key={index} className="grid grid-cols-[1fr_64px_96px_auto] gap-2">
                  <input
                    aria-label={t("registrationAssistant.fields.itemDescription")}
                    value={item.description}
                    onChange={(event) =>
                      setItems((current) =>
                        current.map((entry, i) =>
                          i === index ? { ...entry, description: event.target.value } : entry,
                        ),
                      )
                    }
                    className={inputClass}
                  />
                  <input
                    aria-label={t("registrationAssistant.fields.itemQuantity")}
                    inputMode="decimal"
                    value={item.quantity}
                    onChange={(event) =>
                      setItems((current) =>
                        current.map((entry, i) =>
                          i === index ? { ...entry, quantity: event.target.value } : entry,
                        ),
                      )
                    }
                    className={inputClass}
                  />
                  <input
                    aria-label={t("registrationAssistant.fields.itemUnitPrice")}
                    inputMode="decimal"
                    value={item.unitPrice}
                    onChange={(event) =>
                      setItems((current) =>
                        current.map((entry, i) =>
                          i === index ? { ...entry, unitPrice: event.target.value } : entry,
                        ),
                      )
                    }
                    className={inputClass}
                  />
                  <button
                    type="button"
                    aria-label={t("registrationAssistant.discard")}
                    onClick={() =>
                      setItems((current) => current.filter((_, i) => i !== index))
                    }
                    className="flex size-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setResult(null)}
              className="flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-600 hover:bg-slate-50"
            >
              {t("registrationAssistant.discard")}
            </button>
            <button
              type="button"
              onClick={apply}
              className="flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 px-5 text-sm font-bold text-white shadow-lg shadow-orange-200"
            >
              <Check className="size-4" />
              {t("registrationAssistant.apply")}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
