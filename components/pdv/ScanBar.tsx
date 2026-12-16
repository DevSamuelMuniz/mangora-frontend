"use client";

import { ScanLine, X } from "lucide-react";
import { useT } from "@/i18n/provider";
import { forwardRef } from "react";

type ScanBarProps = {
    value: string;
    onChange: (value: string) => void;
    onEnter: () => void;
    onClear: () => void;
    onBlurRefocus: () => void;
};

/** Campo único do terminal: busca ao vivo por nome/código; código exato adiciona direto. */
const ScanBar = forwardRef<HTMLInputElement, ScanBarProps>(function ScanBar({ value, onChange, onEnter, onClear, onBlurRefocus }, ref) {
    const t = useT();
    return (
        <div className="relative">
            <ScanLine className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-orange-400" />
            <input
                ref={ref}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === "Enter") {
                        event.preventDefault();
                        onEnter();
                    }
                }}
                onBlur={() => setTimeout(onBlurRefocus, 50)}
                placeholder="Buscar por nome ou código — código exato adiciona direto"
                className="h-16 w-full rounded-2xl border-2 border-pdv-line bg-pdv-input pl-14 pr-14 font-mono text-lg font-semibold tracking-wide text-pdv-input-fg shadow-lg shadow-black/20 outline-none placeholder:font-sans placeholder:text-sm placeholder:font-medium placeholder:tracking-normal placeholder:text-pdv-input-fg/40 focus:border-pdv-gold"
            />
            {value && (
                <button type="button" onClick={onClear} aria-label={t("pdv.scan.clear")} className="absolute right-3 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-pdv-fg/80 transition hover:bg-pdv-line hover:text-pdv-fg">
                    <X className="size-4" />
                </button>
            )}
        </div>
    );
});

export default ScanBar;
