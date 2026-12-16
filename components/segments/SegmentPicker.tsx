"use client";

import { Check } from "lucide-react";
import { SEGMENT_KEYS, SEGMENT_PRESETS, type SegmentKey } from "@/lib/segments";
import { SEGMENT_ICONS } from "./segmentIcons";

type SegmentPickerProps = {
  value: SegmentKey | null;
  onChange: (segment: SegmentKey) => void;
  /** Mostra a prévia do menu/cara do segmento escolhido. */
  showPreview?: boolean;
};

/**
 * Onboarding de seleção de área: cinco cartões, um por negócio, com prévia
 * viva do menu e da ação principal antes de confirmar. Só promete o que já
 * existe no sistema — módulo futuro não aparece aqui.
 */
export default function SegmentPicker({ value, onChange, showPreview = true }: SegmentPickerProps) {
  const preset = value ? SEGMENT_PRESETS[value] : null;

  return (
    <div>
      <div role="radiogroup" aria-label="Qual é o seu negócio?" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {SEGMENT_KEYS.map((key) => {
          const option = SEGMENT_PRESETS[key];
          const Icon = SEGMENT_ICONS[key];
          const selected = value === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(key)}
              className={`relative flex min-h-24 flex-col items-start gap-1.5 rounded-2xl border-2 p-3 text-left transition focus-visible:outline-2 focus-visible:outline-orange-500 ${
                selected ? "border-orange-500 bg-orange-50 shadow-sm" : "border-slate-200 bg-white hover:border-orange-300 hover:bg-orange-50/50"
              }`}
            >
              {selected && (
                <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-orange-600 text-white">
                  <Check className="size-3" />
                </span>
              )}
              <span className="flex size-9 items-center justify-center rounded-xl" style={{ backgroundColor: option.accentSoft, color: option.accent }}>
                <Icon className="size-4.5" />
              </span>
              <span className="text-xs font-black leading-4 text-slate-900">{option.label}</span>
              <span className="text-[10px] leading-4 text-slate-500">{option.tagline}</span>
            </button>
          );
        })}
      </div>

      {showPreview && preset && (
        <div aria-live="polite" className="mt-3 rounded-2xl border p-3.5" style={{ backgroundColor: preset.accentSoft, borderColor: `${preset.accent}55` }}>
          <p className="text-[10px] font-black uppercase tracking-[0.14em]" style={{ color: preset.accent }}>
            Prévia — assim o Mangora abre para {preset.label.toLowerCase()}
          </p>
          <p className="mt-1 text-xs font-bold text-slate-800">{preset.homeTitle}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {preset.previewMenu.map((item) => (
              <span key={item} className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow-sm">
                {item}
              </span>
            ))}
          </div>
          <p className="mt-2.5 text-[11px] text-slate-600">
            Ação principal: <strong className="text-orange-700">{preset.primaryAction.label}</strong>. O que não é do seu negócio fica oculto — e você pode ligar depois nas configurações.
          </p>
        </div>
      )}
    </div>
  );
}
