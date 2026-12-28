import { Activity, AlertTriangle } from "lucide-react";
import { useFormatters, useT } from "@/i18n/provider";

const metrics = ["rss", "heap", "network", "writes", "queue", "reconnects", "errors"] as const;
type Metric = typeof metrics[number];
export type ResourceReport = {
  at: string;
  samples: number;
  values: Record<Metric, number | null>;
  limits: Record<Metric, number>;
  alerts: Metric[];
  whatsappEnabled: boolean;
};

export default function ResourcePanel({ report }: { report: ResourceReport }) {
  const t = useT();
  const { formatNumber, formatDateTime } = useFormatters();
  const labels = {
    rss: t("systemAdmin.resources.rss"), heap: t("systemAdmin.resources.heap"),
    network: t("systemAdmin.resources.network"), writes: t("systemAdmin.resources.writes"),
    queue: t("systemAdmin.resources.queue"), reconnects: t("systemAdmin.resources.reconnects"),
    errors: t("systemAdmin.resources.errors"),
  };
  function display(key: Metric, value: number) {
    if (key === "heap") return formatNumber(value) + "%";
    if (key === "rss" || key === "network" || key === "writes") {
      if (value < 1024) return formatNumber(value) + " B";
      const mib = value >= 1048576;
      return formatNumber(Math.round(value / (mib ? 1048576 : 1024) * 10) / 10) + (mib ? " MiB" : " KiB");
    }
    return formatNumber(value);
  }
  return (
    <section className="rounded-2xl border border-[#123d2b]/15 bg-[#fffdf8] p-5 text-[#123d2b]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-black"><Activity size={17} />{t("systemAdmin.resources.title")}</h2>
        <time className="text-xs tabular-nums" dateTime={report.at}>{formatDateTime(report.at)}</time>
      </div>
      {report.alerts.length > 0 && <p role="status" className="mt-3 flex items-center gap-2 rounded-lg bg-[#fff0dc] p-2 text-xs font-bold text-[#943604]">
        <AlertTriangle size={16} className="shrink-0" />{t("systemAdmin.resources.alert")} — {report.alerts.map(key => labels[key]).join(", ")}
      </p>}
      <dl className="my-4 grid gap-x-8 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(key => {
          const value = report.values[key];
          const limit = report.limits[key];
          const warning = report.alerts.includes(key);
          return <div key={key} className="text-xs">
            <dt className="font-bold">{labels[key]}</dt>
            <dd className="mt-1 tabular-nums">
              {value === null ? t("systemAdmin.resources.unavailable") : <>
                <strong className={warning ? "text-[#a93a05]" : ""}>{display(key, value)}</strong> / {display(key, limit)}
                <div aria-hidden className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#123d2b]/10">
                  <div className={warning ? "h-full bg-[#ce4a0a]" : "h-full bg-[#237453]"} style={{ width: Math.min(100, value / limit * 100) + "%" }} />
                </div>
              </>}
            </dd>
          </div>;
        })}
        <div className="text-xs"><dt className="font-bold">WhatsApp</dt>
          <dd className="mt-1">{report.whatsappEnabled ? t("systemAdmin.resources.enabled") : t("systemAdmin.resources.paused")}</dd>
        </div>
      </dl>
      <p className="text-xs leading-relaxed text-[#486353]">{t("systemAdmin.resources.note", { count: report.samples })}</p>
    </section>
  );
}
