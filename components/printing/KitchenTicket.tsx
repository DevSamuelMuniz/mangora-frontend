"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import type { KitchenTicketData } from "@/lib/kitchen-ticket";
import type { KitchenPrintFormat } from "@/types/settings";

/**
 * Comanda de cozinha imprimível, compartilhada por PDV, Pedidos, Cozinha
 * e Mesas. A área de impressão vai para o fim do <body> (portal) e o CSS
 * de impressão esconde todo o resto: sai só a comanda, sem a tela.
 *
 * A impressora é a escolhida no diálogo do sistema/navegador (ou a padrão
 * dele, se o navegador estiver em modo quiosque). Não prometemos impressão
 * silenciosa: o Mangora abre a impressão, quem imprime é o computador.
 */

export const KITCHEN_PRINT_HINT =
  "A comanda sai na impressora escolhida no diálogo de impressão do sistema/navegador. Para sair sem perguntar, deixe a impressora da cozinha como padrão nesse computador.";

function printCss(format: KitchenPrintFormat): string {
  const page = format === "A4" ? "@page { size: A4; margin: 12mm; }" : "@page { size: 80mm auto; margin: 2mm; }";
  return `
    @media print {
      body > *:not(.kitchen-print-root) { display: none !important; }
      .kitchen-print-root { display: block !important; }
      ${page}
    }
  `;
}

/** Uma comanda (área print-only). Sem preço, destino bem grande. */
export function KitchenTicket({ ticket, format }: { ticket: KitchenTicketData; format: KitchenPrintFormat }) {
  const a4 = format === "A4";
  return (
    <div
      style={{
        fontFamily: "monospace",
        color: "#000",
        width: a4 ? "100%" : "72mm",
        pageBreakAfter: "always",
        breakAfter: "page",
        paddingBottom: a4 ? 24 : 12,
      }}
    >
      <p style={{ fontSize: a4 ? 44 : 30, fontWeight: 900, lineHeight: 1.05, margin: 0 }}>
        {ticket.destination}
      </p>
      <p style={{ fontSize: a4 ? 20 : 15, fontWeight: 900, margin: "4px 0 0" }}>
        COMANDA · {ticket.orderLabel}
        {ticket.timeLabel ? ` · ${ticket.timeLabel}` : ""}
      </p>
      {ticket.highlight && (
        <p style={{ fontSize: a4 ? 34 : 24, fontWeight: 900, lineHeight: 1.1, margin: "6px 0 0" }}>
          {ticket.highlight}
        </p>
      )}
      {ticket.customerName && (
        <p style={{ fontSize: a4 ? 18 : 14, margin: "2px 0 0" }}>
          {ticket.customerName}
          {ticket.customerPhone ? ` · ${ticket.customerPhone}` : ""}
        </p>
      )}
      <hr style={{ border: "none", borderTop: "2px dashed #000", margin: "10px 0" }} />
      {ticket.items.map((item, index) => (
        <div key={index} style={{ marginBottom: a4 ? 14 : 9 }}>
          <p style={{ fontSize: a4 ? 24 : 18, fontWeight: 900, margin: 0 }}>{item.title}</p>
          {item.details.map((line) => (
            <p key={line} style={{ fontSize: a4 ? 19 : 15, fontWeight: 700, margin: "1px 0 0 14px" }}>
              {line}
            </p>
          ))}
        </div>
      ))}
      {ticket.notes && (
        <p
          style={{
            fontSize: a4 ? 22 : 17,
            fontWeight: 900,
            border: "2px solid #000",
            padding: "6px 8px",
            margin: "10px 0 0",
          }}
        >
          OBS: {ticket.notes}
        </p>
      )}
      {(ticket.footerLines ?? []).map((line) => (
        <p
          key={line}
          style={{ fontSize: a4 ? 20 : 16, fontWeight: 900, margin: "10px 0 0" }}
        >
          {line}
        </p>
      ))}
    </div>
  );
}

type PrintJob = { tickets: KitchenTicketData[]; format: KitchenPrintFormat; nonce: number };

/**
 * Impressora de comanda da tela: renderiza a área oculta e chama
 * window.print() uma vez por trabalho. `autoPrint` deduplica por pedido
 * (lançar de novo o mesmo pedido não reimprime sozinho); `print` é o
 * botão manual de reimprimir e sempre imprime. A promise resolve quando
 * o diálogo fecha (afterprint), para a tela poder navegar depois.
 */
export function useKitchenTicketPrinter(): {
  print: (tickets: KitchenTicketData[], format: KitchenPrintFormat) => Promise<void>;
  autoPrint: (ticket: KitchenTicketData, format: KitchenPrintFormat) => Promise<void>;
  printArea: ReactNode;
} {
  const [job, setJob] = useState<PrintJob | null>(null);
  const printedKeys = useRef(new Set<string>());
  const resolveRef = useRef<(() => void) | null>(null);

  const finish = useCallback(() => {
    setJob(null);
    resolveRef.current?.();
    resolveRef.current = null;
  }, []);

  useEffect(() => {
    if (!job) return;
    const printTimer = setTimeout(() => window.print(), 80);
    // afterprint fecha o ciclo; o teto evita travar a tela se o navegador
    // não disparar o evento (diálogo cancelado de forma estranha etc.).
    const capTimer = setTimeout(finish, 60_000);
    window.addEventListener("afterprint", finish);
    return () => {
      clearTimeout(printTimer);
      clearTimeout(capTimer);
      window.removeEventListener("afterprint", finish);
    };
  }, [job, finish]);

  const print = useCallback(
    (tickets: KitchenTicketData[], format: KitchenPrintFormat) => {
      if (!tickets.length) return Promise.resolve();
      return new Promise<void>((resolve) => {
        resolveRef.current = resolve;
        setJob({ tickets, format, nonce: Date.now() });
      });
    },
    [],
  );

  const autoPrint = useCallback(
    (ticket: KitchenTicketData, format: KitchenPrintFormat) => {
      if (printedKeys.current.has(ticket.key)) return Promise.resolve();
      printedKeys.current.add(ticket.key);
      return print([ticket], format);
    },
    [print],
  );

  const printArea =
    job && typeof document !== "undefined"
      ? createPortal(
          <div className="kitchen-print-root" style={{ display: "none" }} aria-hidden>
            <style>{printCss(job.format)}</style>
            {job.tickets.map((ticket) => (
              <KitchenTicket key={`${job.nonce}-${ticket.key}`} ticket={ticket} format={job.format} />
            ))}
          </div>,
          document.body,
        )
      : null;

  return { print, autoPrint, printArea };
}
