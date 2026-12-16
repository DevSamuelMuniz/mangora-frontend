import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getSegmentPreset, normalizeSegment, resolveModules, type RawModules } from "@/lib/segments";
import { SEGMENT_ICONS } from "@/components/segments/segmentIcons";

/**
 * Faixa da tela inicial no vocabulário do segmento: mesma marca Mangora,
 * cor de apoio e ação principal do setor. Sem número inventado — os
 * indicadores reais continuam nos cartões abaixo.
 */
export default function SegmentHome({ segment: rawSegment, modules: rawModules }: { segment: string; modules?: RawModules }) {
  const segment = normalizeSegment(rawSegment);
  const preset = getSegmentPreset(segment);
  const modules = resolveModules(segment, rawModules);
  const Icon = SEGMENT_ICONS[segment];
  const primaryVisible = preset.primaryAction.href !== "/pdv" || modules.has("pos");

  return (
    <section
      aria-label={preset.label}
      className="mt-5 flex flex-col gap-4 rounded-2xl border p-4 shadow-sm sm:flex-row sm:items-center sm:p-5"
      style={{ backgroundColor: preset.accentSoft, borderColor: `${preset.accent}55` }}
    >
      <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white shadow-sm" style={{ color: preset.accent }}>
        <Icon className="size-6" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-black uppercase tracking-[0.14em]" style={{ color: preset.accent }}>
          {preset.label}
        </p>
        <h2 className="mt-0.5 text-lg font-black tracking-tight text-slate-950">{preset.homeTitle}</h2>
        <p className="mt-0.5 text-xs leading-5 text-slate-600">{preset.homeSubtitle}</p>
      </div>
      {primaryVisible && (
        <Link
          href={preset.primaryAction.href}
          className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 text-sm font-black text-white shadow-sm transition hover:bg-orange-700"
        >
          {preset.primaryAction.label}
          <ArrowRight className="size-4" />
        </Link>
      )}
    </section>
  );
}
