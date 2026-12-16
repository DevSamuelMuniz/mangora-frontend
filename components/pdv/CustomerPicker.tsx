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
 * Cliente no início do pedido, com busca por nome, telefone ou documento.
 * Quem já foi identificado não precisa ser procurado de novo no pagamento.
 */
export default function CustomerPicker({ customers, requireCustomer, customerId, onCustomer, onNewCustomer }: CustomerPickerProps) {
    const [search, setSearch] = useState("");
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
        : activeCustomers;
    const selected = activeCustomers.find((customer) => customer.id === customerId);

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

    return (
        <div className="rounded-2xl border-2 border-pdv-line bg-pdv-panel p-4">
            <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-fg/70">
                    Cliente {requireCustomer ? "(obrigatório)" : "(opcional)"}
                </p>
                <button type="button" onClick={onNewCustomer} className="flex h-7 items-center gap-1 rounded-lg border border-pdv-line bg-pdv-line px-2 text-[10px] font-bold text-pdv-fg transition hover:border-orange-400/50">
                    <UserPlus className="size-3" /> Novo cliente
                </button>
            </div>

            {selected && !search ? (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-pdv-gold/10 px-3 py-2.5">
                    <span className="min-w-0">
                        <p className="truncate text-xs font-bold text-pdv-fg">{selected.tradeName || selected.name}</p>
                        <p className="font-mono text-[10px] text-pdv-fg/50">
                            {formatDocument(selected.document, selected.type === "COMPANY" ? "COMPANY" : "INDIVIDUAL")}
                            {selected.phone ? ` · ${formatPhone(selected.phone)}` : ""}
                        </p>
                    </span>
                    <button type="button" onClick={() => onCustomer("")} aria-label="Remover cliente" className="flex size-7 shrink-0 items-center justify-center rounded-md text-pdv-fg/50 transition hover:bg-pdv-line hover:text-pdv-fg">
                        <X className="size-3.5" />
                    </button>
                </div>
            ) : (
                <>
                    <div className="relative mt-2">
                        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-pdv-fg/40" />
                        <input
                            type="text"
                            value={search}
                            onChange={(event) => handleSearch(event.target.value)}
                            placeholder="Buscar por nome, telefone ou CPF/CNPJ…"
                            aria-label="Buscar cliente"
                            className="h-11 w-full rounded-xl border border-pdv-line bg-pdv-input pl-9 pr-9 text-sm font-semibold text-pdv-input-fg outline-none placeholder:font-normal placeholder:text-pdv-input-fg/40 focus:border-pdv-gold"
                        />
                        {search && (
                            <button type="button" onClick={() => setSearch("")} aria-label="Limpar busca de cliente" className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-pdv-fg/50 transition hover:bg-pdv-line hover:text-pdv-fg">
                                <X className="size-3.5" />
                            </button>
                        )}
                    </div>
                    {query ? (
                        filtered.length ? (
                            <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-pdv-line">
                                {filtered.map((customer) => (
                                    <button
                                        key={customer.id}
                                        type="button"
                                        onClick={() => { onCustomer(customer.id); setSearch(""); }}
                                        aria-pressed={customerId === customer.id}
                                        className={`flex w-full items-center justify-between gap-2 border-b border-pdv-line/70 px-3 py-2.5 text-left transition last:border-b-0 hover:bg-pdv-line ${customerId === customer.id ? "bg-pdv-gold/10" : ""}`}
                                    >
                                        <span className="min-w-0">
                                            <p className="truncate text-xs font-bold text-pdv-fg">{customer.tradeName || customer.name}</p>
                                            <p className="font-mono text-[10px] text-pdv-fg/50">
                                                {formatDocument(customer.document, customer.type === "COMPANY" ? "COMPANY" : "INDIVIDUAL")}
                                                {customer.phone ? ` · ${formatPhone(customer.phone)}` : ""}
                                            </p>
                                        </span>
                                        <CheckCircle2 className="size-4 shrink-0 text-pdv-gold" />
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <p className="mt-2 rounded-xl border border-pdv-line bg-pdv-field px-3 py-3 text-center font-mono text-[10px] text-pdv-fg/50">
                                Nenhum cliente encontrado para &ldquo;{search}&rdquo;
                            </p>
                        )
                    ) : (
                        <p className="mt-2 font-mono text-[10px] text-pdv-fg/40">Sem cliente = consumidor final.</p>
                    )}
                </>
            )}
        </div>
    );
}
