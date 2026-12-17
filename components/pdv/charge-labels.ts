import { elapsedMinutes } from "@/lib/pdv-open-accounts";
import type { PosCharge } from "@/types/pos-settlement";

type Translate = (key: string, params?: Record<string, string | number>) => string;

/** "Mesa 6", "Delivery #PED-000009", "Venda #000012" no idioma da tela. */
export function chargeTitle(charge: PosCharge, t: Translate): string {
    if (charge.chargeType === "TABLE") {
        const raw = charge.tableLabel ?? charge.table?.name ?? charge.code;
        const name = raw.replace(/^(mesa|table)\s+/i, "").trim() || raw;
        return t("pdv.openAccounts.tableTitle", { name });
    }
    if (charge.chargeType === "SALE") {
        return t("pdv.openAccounts.saleTitle", { code: charge.code });
    }
    const fulfillment = charge.fulfillment
        ? t(`pdv.openAccounts.fulfillment.${charge.fulfillment}`)
        : t("pdv.openAccounts.fulfillment.COUNTER");
    return `${fulfillment} ${charge.code}`;
}

/** Cliente quando há; senão o destino (mesa/comanda) ou "sem cliente". */
export function chargeSubtitle(charge: PosCharge, t: Translate): string {
    if (charge.customerName?.trim()) return charge.customerName;
    if (charge.chargeType === "ORDER" && charge.tableLabel) return charge.tableLabel;
    return t("pdv.openAccounts.noCustomer");
}

/** "agora", "há 12 min", "há 1h05", "há 2d" no idioma da tela. */
export function chargeElapsedLabel(charge: PosCharge, t: Translate, now = new Date()): string {
    const minutes = elapsedMinutes(charge, now);
    if (minutes < 1) return t("pdv.openAccounts.elapsedNow");
    if (minutes < 60) return t("pdv.openAccounts.elapsedMinutes", { count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
        return t("pdv.openAccounts.elapsedHours", {
            hours,
            minutes: String(minutes % 60).padStart(2, "0"),
        });
    }
    return t("pdv.openAccounts.elapsedDays", { count: Math.floor(hours / 24) });
}
