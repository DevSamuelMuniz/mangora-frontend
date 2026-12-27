"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, Lock, MessageCircle, QrCode, TriangleAlert, Unplug } from "lucide-react";
import QRCode from "qrcode";

import { useT } from "@/i18n/provider";
import { apiRequest } from "@/lib/api/client";
import { useToast } from "@/components/ui/toast";

/**
 * Módulo OPCIONAL de WhatsApp automático (beta): o dono pareia o próprio
 * número por QR code e passa a receber o resumo de cada pedido do link
 * público direto no WhatsApp, sem o cliente clicar em enviar.
 *
 * É conexão NÃO oficial (biblioteca open source): o aviso de risco e o
 * aceite explícito são obrigatórios antes de conectar, e a tela nunca
 * chama isso de "integração com WhatsApp".
 */

type WhatsappAutoStatus = {
  available: boolean;
  planAllowed: boolean;
  plan: string;
  unavailableReason: string | null;
  status: "DISCONNECTED" | "AWAITING_QR" | "CONNECTING" | "CONNECTED" | "ERROR";
  phoneNumber: string | null;
  riskAcceptedAt: string | null;
  lastConnectedAt: string | null;
  lastError: string | null;
  qr: string | null;
  pendingMessages: number;
  failedMessages: number;
  customerConfirmationEnabled?: boolean;
};

export default function WhatsappAutoSettings() {
  const t = useT();
  const toast = useToast();
  const [data, setData] = useState<WhatsappAutoStatus | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [qrImage, setQrImage] = useState<string | null>(null);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const status = await apiRequest<WhatsappAutoStatus>("/companies/current/whatsapp-auto");
      if (mounted.current) {
        setData(status);
        setLoadError(false);
      }
      return status;
    } catch {
      if (mounted.current) setLoadError(true);
      return null;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => {
      mounted.current = false;
    };
  }, [refresh]);

  const waiting = data?.status === "AWAITING_QR" || data?.status === "CONNECTING";
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => void refresh(), 3000);
    return () => window.clearInterval(timer);
  }, [waiting, refresh]);

  useEffect(() => {
    if (!data?.qr) {
      setQrImage(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(data.qr, { width: 264, margin: 2 })
      .then((url) => {
        if (!cancelled) setQrImage(url);
      })
      .catch(() => {
        if (!cancelled) setQrImage(null);
      });
    return () => {
      cancelled = true;
    };
  }, [data?.qr]);

  async function act(path: "connect" | "disconnect") {
    if (busy) return;
    setBusy(true);
    try {
      const status = await apiRequest<WhatsappAutoStatus>(
        `/companies/current/whatsapp-auto/${path}`,
        {
          method: "POST",
          body: JSON.stringify(path === "connect" ? { acceptRisk: accepted } : {}),
        },
      );
      if (mounted.current) {
        setData(status);
        if (path === "disconnect") setAccepted(false);
      }
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("publicOrder.owner.whatsappAutoError"));
      void refresh();
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function toggleCustomerConfirmation(enabled: boolean) {
    if (busy || !data) return;
    setBusy(true);
    setData({ ...data, customerConfirmationEnabled: enabled });
    try {
      const status = await apiRequest<WhatsappAutoStatus>(
        "/companies/current/whatsapp-auto/settings",
        {
          method: "POST",
          body: JSON.stringify({ customerConfirmationEnabled: enabled }),
        },
      );
      if (mounted.current) setData(status);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : t("publicOrder.owner.whatsappAutoError"));
      void refresh();
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  const connected = data?.status === "CONNECTED";
  const statusLabel = !data
    ? t("publicOrder.owner.whatsappAutoLoading")
    : connected
      ? t("publicOrder.owner.whatsappAutoConnected")
      : data.status === "AWAITING_QR"
        ? t("publicOrder.owner.whatsappAutoAwaitingQr")
        : data.status === "CONNECTING"
          ? t("publicOrder.owner.whatsappAutoConnecting")
          : data.status === "ERROR"
            ? t("publicOrder.owner.whatsappAutoErrorStatus")
            : t("publicOrder.owner.whatsappAutoDisconnected");

  return (
    <section
      aria-labelledby="whatsapp-auto-title"
      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <h3 id="whatsapp-auto-title" className="flex items-center gap-2 text-base font-extrabold text-slate-950">
        <MessageCircle className="size-5 text-emerald-700" aria-hidden />
        {t("publicOrder.owner.whatsappAutoTitle")}
        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900">
          {t("publicOrder.owner.whatsappAutoBeta")}
        </span>
      </h3>
      <p className="mt-1 text-sm leading-5 text-slate-600">
        {t("publicOrder.owner.whatsappAutoHint")}
      </p>

      <p role="status" className="mt-3 flex items-center gap-2 text-sm font-bold text-slate-800">
        <span
          aria-hidden
          className={`size-2 rounded-full ${connected ? "bg-emerald-600" : waiting ? "bg-amber-500" : "bg-slate-400"}`}
        />
        {statusLabel}
        {connected && data?.phoneNumber ? ` · +${data.phoneNumber}` : ""}
      </p>

      {loadError && !data && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold leading-5 text-red-800">
          {t("publicOrder.owner.whatsappAutoLoadError")}
        </p>
      )}

      {data && !data.available && (
        <p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-900">
          {data.unavailableReason ?? t("publicOrder.owner.whatsappAutoUnavailable")}
        </p>
      )}

      {data?.lastError && !connected && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold leading-5 text-red-800">
          {t("publicOrder.owner.whatsappAutoErrorStatus")}. Tente conectar de novo; se continuar, fale com o suporte.
        </p>
      )}

      {data && data.failedMessages > 0 && (
        <p className="mt-2 text-xs leading-5 text-slate-600">
          {t("publicOrder.owner.whatsappAutoQueue")
            .replace("{pending}", String(data.pendingMessages))
            .replace("{failed}", String(data.failedMessages))}
        </p>
      )}

      {data && !data.planAllowed && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Lock className="size-4" aria-hidden />
            {t("publicOrder.owner.whatsappAutoPlanLockedTitle")}
          </p>
          <p className="mt-1 text-sm leading-5 text-slate-600">
            {t("publicOrder.owner.whatsappAutoPlanLockedHint")}
          </p>
          <a
            href="/assinatura"
            className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-orange-600 px-4 text-sm font-bold text-white hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-orange-600"
          >
            {t("publicOrder.owner.whatsappAutoUpgrade")}
          </a>
        </div>
      )}

      {data?.available && data.planAllowed && !connected && (
        <>
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
            <p className="flex items-start gap-2 text-xs font-bold leading-5 text-amber-900">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t("publicOrder.owner.whatsappAutoRisk")}
            </p>
            <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-2 text-sm font-semibold leading-5 text-slate-800">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(event) => setAccepted(event.target.checked)}
                className="mt-1 size-4 shrink-0 accent-emerald-700"
              />
              {t("publicOrder.owner.whatsappAutoAccept")}
            </label>
          </div>

          {data.status === "AWAITING_QR" && qrImage && (
            <div className="mt-4 flex flex-col items-center gap-2">
              {/* QR gerado no navegador a partir do código de pareamento. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrImage}
                alt={t("publicOrder.owner.whatsappAutoQrAlt")}
                width={264}
                height={264}
                className="rounded-xl border border-slate-200"
              />
              <p className="max-w-xs text-center text-xs leading-5 text-slate-600">
                {t("publicOrder.owner.whatsappAutoQrHint")}
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={!accepted || busy}
            aria-busy={busy}
            onClick={() => void act("connect")}
            className="mt-4 flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:cursor-default disabled:opacity-50"
          >
            {busy || waiting ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
            ) : (
              <QrCode className="size-4" aria-hidden />
            )}
            {t(
              data.status === "AWAITING_QR"
                ? "publicOrder.owner.whatsappAutoNewQr"
                : "publicOrder.owner.whatsappAutoConnect",
            )}
          </button>
        </>
      )}

      {data?.available && data.planAllowed && (
        <label className="mt-4 flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <input
            type="checkbox"
            checked={data.customerConfirmationEnabled !== false}
            disabled={busy}
            onChange={(event) => void toggleCustomerConfirmation(event.target.checked)}
            className="mt-1 size-4 shrink-0 accent-emerald-700"
          />
          <span>
            <span className="block text-sm font-bold text-slate-900">
              {t("publicOrder.owner.whatsappAutoCustomerConfirmation")}
            </span>
            <span className="mt-0.5 block text-xs leading-5 text-slate-600">
              {t("publicOrder.owner.whatsappAutoCustomerConfirmationHint")}
            </span>
          </span>
        </label>
      )}

      {data?.available && connected && (
        <button
          type="button"
          disabled={busy}
          aria-busy={busy}
          onClick={() => void act("disconnect")}
          className="mt-4 flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-bold text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-red-700 disabled:opacity-50"
        >
          {busy ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
          ) : (
            <Unplug className="size-4" aria-hidden />
          )}
          {t("publicOrder.owner.whatsappAutoDisconnect")}
        </button>
      )}
    </section>
  );
}
