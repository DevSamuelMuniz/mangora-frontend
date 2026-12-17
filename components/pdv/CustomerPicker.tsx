"use client";

import { useState } from "react";
import { CheckCircle2, Search, UserPlus, X } from "lucide-react";
import { formatDocument, formatPhone } from "@/lib/format";
import type { Customer } from "@/types/customer";

type CustomerPickerProps = {
    customers: Customer[];
    requireCustomer: boolean;
    customerId: string;
    onCustomer: (id: string) => void;
    onNewCustomer: () => void;
};

/**
 * Cliente direto no card do PDV, sem modal: input apertadinho busca quem
 * já existe e as sugestões abrem por cima (absolute), então o carrinho
 * não é espremido nem empurrado. Modal fica só para criar cliente novo.
 */
export default function CustomerPicker({ customers, requireCustomer, customerId, onCustomer, onNewCustomer }: CustomerPickerProps) {
    const [search, setSearch] = useState("");
    const [focused, setFocused] = useState(false);
    const activeCustomers = customers.filter((customer) => customer.active);
    const query = search.trim().toLocaleLowerCase("pt-BR");
    const digits = search.replace(/\D/g, "");
    const filtered = query
        ? activeCustomers.filter((customer) =>
              `${customer.name} ${customer.tradeName ?? ""} ${customer.document ?? ""} ${customer.phone ?? ""}`
                  .toLocaleLowerCase("pt-BR")
                  .includes(query) ||
              (digits.length >= 4 && `${customer.document ?? ""}${customer.phone ?? ""}`.replace(/\D/g, "").includes(digits)),
          )
        : [];
    const selected = activeCustomers.find((customer) => customer.id === customerId) ?? null;
    const showSuggestions = focused && Boolean(query);

    function handleSearch(value: string) {
        setSearch(value);
        const valueDigits = value.replace(/\D/g, "");
        if (valueDigits.length >= 11) {
            const exact = activeCustomers.find((customer) => customer.document.replace(/\D/g, "") === valueDigits);
            if (exact) {
                onCustomer(exact.id);
                setSearch("");
            }
        }
    }

    function pick(customer: Customer) {
        onCustomer(customer.id);
        setSearch("");
        setFocused(false);
    }

    return (
        <div className="relative shrink-0 rounded-2xl border border-pdv-line bg-pdv-panel px-2.5 py-2">
            <div className="flex items-center justify-between gap-2">
                <label htmlFor="pdv-customer-search" className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-pdv-fg/50">
                    Cliente {requireCustomer ? "(obrigatório)" : "(opcional)"}
                </label>
                <button type="button" onClick={onNewCustomer} className="flex h-6 items-center gap-1 rounded-lg border border-pdv-line bg-pdv-line px-1.5 text-[10px] font-bold text-pdv-fg transition hover:border-orange-400/50">
                    <UserPlus className="size-3" /> Novo cliente
                </button>
            </div>
            <div className="relative mt-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-pdv-fg/40" />
                <input
                    id="pdv-customer-search"
                    type="text"
                    value={search || (selected ? selected.tradeName || selected.name : "")}
                    onChange={(event) => handleSearch(event.target.value)}
                    onFocus={(event) => {
                        setFocused(true);
                        if (selected && !search) event.target.select();
                    }}
                    onBlur={() => window.setTimeout(() => setFocused(false), 120)}
                    onKeyDown={(event) => {
                        if (event.key === "Escape") {
                            setSearch("");
                            setFocused(false);
                        }
                        if (event.key === "Enter" && filtered.length === 1) {
                            event.preventDefault();
                            pick(filtered[0]);
                        }
                    }}
                    placeholder="Consumidor final — buscar nome, telefone ou CPF…"
                    aria-label="Buscar cliente"
                    role="combobox" aria-expanded={showSuggestions} aria-controls="pdv-customer-suggestions"
                    autoComplete="off"
                    className={`h-9 w-full rounded-xl border bg-pdv-input pl-8 pr-8 text-[13px] font-semibold text-pdv-input-fg outline-none placeholder:font-normal placeholder:text-pdv-input-fg/40 focus:border-pdv-gold ${
                        requireCustomer && !selected ? "border-orange-400/70" : "border-pdv-line"
                    }`}
                />
                {(search || selected) && (
                    <button
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                            setSearch("");
                            if (selected) onCustomer("");
                        }}
                        aria-label={selected && !search ? "Remover cliente" : "Limpar busca de cliente"}
                        className="absolute right-1.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-pdv-fg/50 transition hover:bg-pdv-line hover:text-pdv-fg"
                    >
                        <X className="size-3.5" />
                    </button>
                )}
            </div>
            {showSuggestions && (
                <div id="pdv-customer-suggestions" role="listbox" className="absolute inset-x-2.5 top-full z-30 mt-1 max-h-52 overflow-y-auto rounded-xl border border-pdv-line bg-pdv-panel shadow-2xl shadow-black/40">
                    {filtered.length ? (
                        filtered.map((customer) => (
                            <button
                                key={customer.id}
                                type="button"
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => pick(customer)}
                                aria-pressed={customerId === customer.id}
                                className={`flex w-full items-center justify-between gap-2 border-b border-pdv-line/70 px-3 py-2 text-left transition last:border-b-0 hover:bg-pdv-line ${customerId === customer.id ? "bg-pdv-gold/10" : ""}`}
                            >
                                <span className="min-w-0">
                                    <span className="block truncate text-xs font-bold text-pdv-fg">{customer.tradeName || customer.name}</span>
                                    <span className="block font-mono text-[10px] text-pdv-fg/50">
                                        {formatDocument(customer.document, customer.type === "COMPANY" ? "COMPANY" : "INDIVIDUAL")}
                                        {customer.phone ? ` · ${formatPhone(customer.phone)}` : ""}
                                    </span>
                                </span>
                                <CheckCircle2 className="size-4 shrink-0 text-pdv-gold" />
                            </button>
                        ))
                    ) : (
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                            <p className="min-w-0 truncate font-mono text-[10px] text-pdv-fg/50">Nenhum cliente para &ldquo;{search}&rdquo;</p>
                            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={onNewCustomer} className="shrink-0 text-[11px] font-black text-orange">
                                Criar novo
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
