"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { LoaderCircle, Printer, X } from "lucide-react";
import { useT } from "@/i18n/provider";
import PrintSettings from "./PrintSettings";

type Props = {
  kind: "label" | "receipt";
  title: string;
  children: ReactNode;
  onClose: () => void;
  onConfirm: (pdfOnly: boolean) => Promise<void>;
  canConfirm?: boolean;
};

/** Preparation alone has no print/download side effects. Only confirmation sends a job. */
export default function PrintDialog({ kind, title, children, onClose, onConfirm, canConfirm = true }: Props) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); document.body.style.overflow = previousOverflow; previous?.focus(); };
  }, []);

  async function confirm(pdfOnly = false) {
    if (lock.current || !canConfirm) return;
    lock.current = true;
    setBusy(true); setError("");
    try {
      // Impressão nunca prende a tela: se o documento não ficar pronto em
      // 10s, libera fechar/cancelar e mostra o erro em vez de travar o PDV.
      await Promise.race([
        onConfirm(pdfOnly),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(t("labels.printError"))), 10_000),
        ),
      ]);
      onClose();
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : t("labels.printError")); }
    finally { lock.current = false; setBusy(false); }
  }

  return <dialog ref={dialog} aria-labelledby="print-dialog-title" onCancel={() => onClose()} className="fixed m-auto max-h-[92dvh] w-[calc(100%_-_2rem)] max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm">
    <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4">
      <div><h2 id="print-dialog-title" className="text-xl font-black">{title}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{t("labels.dialog.hint")}</p></div>
      <button type="button" aria-label={t("labels.dialog.close")} onClick={onClose} className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-orange-600 disabled:cursor-wait disabled:opacity-50"><X className="size-5" /></button>
    </header>
    <div className="grid items-start gap-5 p-5 md:grid-cols-[minmax(0,1fr)_320px]">
      <fieldset disabled={busy} className="min-w-0 space-y-4 disabled:opacity-60">{children}</fieldset>
      <aside className="min-w-0">
        <fieldset disabled={busy} className="min-w-0 disabled:opacity-60"><PrintSettings kind={kind} embedded /></fieldset>
      </aside>
    </div>
    <footer className="sticky bottom-0 border-t border-slate-200 bg-white px-5 py-4">
      <div className="min-h-5 text-xs" aria-live="polite">{error ? <p role="alert" className="font-semibold text-red-700">{error}</p> : busy ? <p role="status" className="text-slate-600">{t("labels.printing")}</p> : null}</div>
      <div className="mt-3 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onClose} className="h-11 cursor-pointer rounded-xl border border-slate-300 px-4 text-sm font-bold hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-orange-600 disabled:cursor-wait disabled:opacity-50">{t("labels.dialog.cancel")}</button>
        <button type="button" disabled={busy || !canConfirm} onClick={() => void confirm(true)} className="h-11 cursor-pointer rounded-xl border border-slate-300 px-4 text-sm font-bold hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-50">{t("labels.downloadPdf")}</button>
        <button type="button" disabled={busy || !canConfirm} aria-busy={busy} onClick={() => void confirm()} className="flex h-11 min-w-48 cursor-pointer items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-bold text-white hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-50">{busy ? <LoaderCircle className="size-4 animate-spin" /> : <Printer className="size-4" />}{t("labels.dialog.confirm")}</button>
      </div>
    </footer>
  </dialog>;
}
