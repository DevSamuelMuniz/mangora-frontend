"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  ImageIcon,
  LoaderCircle,
  MessageCircle,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";

import BrandLogo from "@/components/brand/BrandLogo";
import ModalDialog from "@/components/ui/ModalDialog";
import PublicOrderQuestionFields from "./PublicOrderQuestionFields";
import { applicablePublicQuestions, preparePublicAnswers, presentQuestionValue, questionAnswerValid, questionMatchesItems, quoteModeFor, QUOTE_QUESTION_ID, validInspirationUrl, validRequestedDate } from "@/lib/public-order-questions";
import { useFormatters, useT } from "@/i18n/provider";
import { ApiError, apiRequest } from "@/lib/api/client";
import { rememberTrackingDestination } from "@/lib/public-order-tracking-destination";
import {
  CONFECTIONERY_EVENT_TYPES,
  cartLineKey,
  cartLineUnitPrice,
  groupItemsByCategory,
  isSingleChoiceGroup,
  publicCartTotals,
  publicOrderKind,
  publicOrderVocabulary,
  publicOrderWhatsappUrl,
  type PublicCartLine,
} from "@/lib/public-order";
import type {
  PublicOrderAddon,
  PublicOrderAnswers,
  PublicOrderConfirmation,
  PublicOrderFulfillment,
  PublicOrderInput,
  PublicOrderItem,
  PublicOrderQuestionAnswer,
  PublicStorePageData,
} from "@/types/public-order";

/**
 * Link público de pedido da loja (sem login): fluxo guiado progressivo —
 * tipo do pedido, perguntas condicionais uma etapa por vez, dados e
 * revisão — com catálogo/opções/adicionais vindos da loja (nada fixo).
 * Casamento/personalizado coleta o máximo útil e desvia para conversa
 * humana com resumo pronto no WhatsApp, sem fechar preço sozinho.
 * Sem pagamento online e sem WhatsApp automático.
 */

const inputClass =
  "h-12 w-full rounded-2xl border border-[#193511]/15 bg-white px-4 text-base font-semibold text-[#161916] outline-none transition placeholder:font-medium placeholder:text-[#161916]/35 focus:border-[#F89E09] focus:ring-4 focus:ring-[#F89E09]/20";
const labelClass = "block text-sm font-extrabold text-[#193511]";
const displayFont = "font-[family-name:var(--font-bricolage)]";

type DetailStepId = "event" | "whenGuests" | "cake" | "sweetsPhoto" | "questions" | "device" | "whenFulfillment";

export default function PublicOrderPage({ data }: { data: PublicStorePageData }) {
  const t = useT();
  const { formatCurrency, formatDateTime } = useFormatters();
  const { store, config, items, addons } = data;
  const configuredCakeGuide=(config.questions??[]).some(question=>question.appliesTo.eventTypes.some(type=>CONFECTIONERY_EVENT_TYPES.some(event=>event.value===type.toUpperCase()))||(question.id==="eventType"&&question.options.includes("CASAMENTO_PERSONALIZADO")));
  const kind = configuredCakeGuide?"CONFECTIONERY":publicOrderKind(store.segment,store.name);
  const vocab = publicOrderVocabulary(kind);
  const isConfectionery = kind === "CONFECTIONERY";

  const [step, setStep] = useState(0);
  const [detailIndex, setDetailIndex] = useState(0);
  const [eventType, setEventType] = useState<string | null>(null);
  const [lines, setLines] = useState<PublicCartLine[]>([]);
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [sheetItem, setSheetItem] = useState<PublicOrderItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  const [scheduledFor, setScheduledFor] = useState("");
  const [guests, setGuests] = useState("");
  const [answers, setAnswers] = useState<PublicOrderAnswers>({});
  const [customAnswers,setCustomAnswers]=useState<Record<string,PublicOrderQuestionAnswer>>({});
  const [fulfillmentChoice, setFulfillment] = useState<PublicOrderFulfillment>(
    config.fulfillmentOptions?.[0] ?? vocab.fulfillments[0],
  );
  const [address, setAddress] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<PublicOrderConfirmation | null>(null);
  const [rememberRoute, setRememberRoute] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const submitLock = useRef(false);

  useEffect(() => {
    if (!error) return;
    const fields: Record<string, string> = {
      [t("publicOrder.review.errorName")]: "customerName",
      [t("publicOrder.review.errorPhone")]: "customerPhone",
      [t("publicOrder.review.errorAddress")]: "address",
      [t("publicOrder.review.errorWhen")]: document.getElementById("scheduledFor") ? "scheduledFor" : "scheduledFor2",
    };
    const field = document.getElementById(fields[error] ?? "");
    (field ?? errorRef.current)?.focus();
  }, [error, t]);

  const configuredQuestions=config.questions??[];
  const chosenItems=lines.map(line=>line.item);
  const eventRules=configuredQuestions.some(question=>question.appliesTo.eventTypes.length>0&&questionMatchesItems(question,chosenItems));
  const directQuote=chosenItems.some(item=>item.priceOnRequest===true)||quoteModeFor(configuredQuestions,eventType,chosenItems);
  const cakeGuide=config.cakeDetailItemIds==null
    ? isConfectionery&&directQuote
    : chosenItems.some(item=>config.cakeDetailItemIds?.includes(item.id));
  const hasEventStep=chosenItems.length>0&&(cakeGuide||eventRules);
  const effectiveEvent=hasEventStep?eventType:null;
  const effectiveAnswers:PublicOrderAnswers=cakeGuide?{...answers,childGender:effectiveEvent==="BATIZADO"?answers.childGender:null}
    :kind==="TECHNICAL_SERVICE"?{deviceProblem:answers.deviceProblem}:kind==="BEAUTY"?{professionalPreference:answers.professionalPreference}:{};
  const human=chosenItems.some(item=>item.priceOnRequest===true)||quoteModeFor(configuredQuestions,effectiveEvent,chosenItems);
  const confirmedHuman=human||confirmation?.needsHumanConversation===true||confirmation?.priceOnRequest===true;
  const activeQuestions=applicablePublicQuestions(configuredQuestions,effectiveEvent,chosenItems,customAnswers).filter(question=>question.id!==QUOTE_QUESTION_ID);
  const guestCount=cakeGuide&&guests.trim()?Number(guests):null;
  const structuredAnswers=preparePublicAnswers(effectiveAnswers,effectiveEvent,guestCount,human,activeQuestions,customAnswers);
  const visibleQuestions=activeQuestions.filter(question=>!["eventType","guests","guestsCount","inspiration","inspirationPhotoUrl","wantsSweets","sweets"].includes(question.id)||!cakeGuide);
  const questionInvalid=activeQuestions.find(question=>!questionAnswerValid(question,structuredAnswers[question.id]));
  const detailsNeedDate=human||config.scheduleMode==="REQUIRED"||(config.scheduleMode!=="OPTIONAL"&&config.scheduleMode!=="HIDDEN"&&vocab.whenRequired);
  const showDate=human||config.scheduleMode!=="HIDDEN";
  const effectiveDate=showDate?scheduledFor:"";
  const fulfillmentOptions=config.fulfillmentOptions?.length?config.fulfillmentOptions:vocab.fulfillments;
  const fulfillment=fulfillmentOptions.includes(fulfillmentChoice)?fulfillmentChoice:fulfillmentOptions[0];
  const quoteItem=(item:PublicOrderItem)=>item.priceOnRequest===true||quoteModeFor(configuredQuestions,effectiveEvent,[item]);
  const depositPercent = config.depositPercent ?? 0;
  const selectedAddons = useMemo(
    () =>
      addons
        .filter((addon) => (addonQty[addon.id] ?? 0) > 0)
        .map((addon) => ({ addon, quantity: addonQty[addon.id] })),
    [addons, addonQty],
  );
  const totals = useMemo(
    () => publicCartTotals(lines, selectedAddons, depositPercent),
    [lines, selectedAddons, depositPercent],
  );

  const detailSteps: DetailStepId[]=[
    ...(hasEventStep?["event"] as const:[]),
    ...(cakeGuide?["whenGuests","cake","sweetsPhoto"] as const:kind==="TECHNICAL_SERVICE"?["device"] as const:[]),
    ...(visibleQuestions.length?["questions"] as const:[]),
    "whenFulfillment",
  ];
  const currentDetailIndex = Math.min(detailIndex, detailSteps.length - 1);
  const detailStep = detailSteps[currentDetailIndex];

  const categories = useMemo(() => groupItemsByCategory(items), [items]);
  const visibleGroups = categories
    .filter((group) => !category || group.category === category)
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          !search.trim() ||
          `${item.name} ${item.description ?? ""}`
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase()
            .includes(search.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase()),
      ),
    }))
    .filter((group) => group.items.length > 0);

  const eventLabel = effectiveEvent
    ? t(`publicOrder.event.${eventType}.label`)
    : null;
  const whenLabel = effectiveDate ? formatDateTime(new Date(effectiveDate)) : null;
  const fulfillmentLabel = t(
    fulfillment === "DELIVERY"
      ? "publicOrder.details.delivery"
      : fulfillment === "PICKUP"
        ? "publicOrder.details.pickup"
        : "publicOrder.details.onSite",
  );
  const summaryData = {
    storeName: store.name,
    customerName,
    eventLabel,
    whenLabel,
    guestsCount: guestCount,
    linesLabel: lines.map(
      (line) =>
        `${line.quantity}× ${line.item.name}${line.options.length ? ` (${line.options.map((option) => option.label).join(", ")})` : ""}${line.notes ? ` — ${line.notes}` : ""}`,
    ),
    addonsLabel: selectedAddons.map(
      (entry) => `${entry.quantity}× ${entry.addon.label}`,
    ),
    answers: effectiveAnswers,
    fulfillmentLabel,
    address:fulfillment==="DELIVERY"?address:"",
    totalLabel: !human && totals.total > 0 ? formatCurrency(totals.total) : null,
    depositLabel: !human && totals.deposit > 0 ? formatCurrency(totals.deposit) : null,
    remainingLabel: !human && totals.total > 0 ? formatCurrency(totals.remaining) : null,
    needsHuman: human,
    customQuestionLabels: activeQuestions.map(question=>question.label+": "+presentQuestionValue(structuredAnswers[question.id],t("publicOrder.builder.yes"),t("publicOrder.builder.no"))).filter(line=>!line.endsWith(": ")),
  };
  const whatsappFallbackUrl = publicOrderWhatsappUrl(store.whatsapp, summaryData);

  function scrollTop() {
    topRef.current?.scrollIntoView({ block: "start" });
  }

  function goTo(nextStep: number, nextDetail = 0) {
    if (submitLock.current) return;
    setError("");
    setStep(nextStep);
    setDetailIndex(nextDetail);
    scrollTop();
  }

  function validateStep(current: number): string {
    if (current === 0) {
      if (lines.length === 0) {
        return t("publicOrder.review.errorEmpty");
      }
    }
    if (current === 1) {
      if (hasEventStep&&!effectiveEvent) return t("publicOrder.review.errorEvent");
      if (detailsNeedDate && !validRequestedDate(scheduledFor,human)) return t(human?"publicOrder.quote.errorDate":"publicOrder.review.errorWhen");
      if (cakeGuide&&((human&&guestCount===null)||(guestCount!==null&&(!Number.isInteger(guestCount)||guestCount<1||guestCount>100000)))) return t("publicOrder.quote.errorGuests");
      if (cakeGuide&&human&&!effectiveAnswers.inspiration?.trim()&&!effectiveAnswers.inspirationPhotoUrl?.trim()) return t("publicOrder.quote.errorModel");
      if (!validInspirationUrl(effectiveAnswers.inspirationPhotoUrl??"")) return t("publicOrder.quote.errorPhoto");
      if (cakeGuide&&human&&typeof effectiveAnswers.wantsSweets!=="boolean") return t("publicOrder.quote.errorSweets");
      if (questionInvalid) return t("publicOrder.builder.requiredAnswer",{label:questionInvalid.label});
      if (fulfillment === "DELIVERY" && !address.trim()) {
        return t("publicOrder.review.errorAddress");
      }
    }
    if (current === 2) {
      if (customerName.trim().length < 2) return t("publicOrder.review.errorName");
      if (customerPhone.replace(/\D/g, "").length < 10) {
        return t("publicOrder.review.errorPhone");
      }
    }
    return "";
  }

  function next() {
    if (step === 1 && currentDetailIndex < detailSteps.length - 1) {
      const problem=
        detailStep==="event"&&!effectiveEvent?t("publicOrder.review.errorEvent")
        :detailStep==="whenGuests"&&detailsNeedDate&&!validRequestedDate(scheduledFor,human)?t(human?"publicOrder.quote.errorDate":"publicOrder.review.errorWhen")
        :detailStep==="whenGuests"&&((human&&guestCount===null)||(guestCount!==null&&(!Number.isInteger(guestCount)||guestCount<1||guestCount>100000)))?t("publicOrder.quote.errorGuests")
        :detailStep==="sweetsPhoto"&&human&&!effectiveAnswers.inspiration?.trim()&&!effectiveAnswers.inspirationPhotoUrl?.trim()?t("publicOrder.quote.errorModel")
        :detailStep==="sweetsPhoto"&&!validInspirationUrl(effectiveAnswers.inspirationPhotoUrl??"")?t("publicOrder.quote.errorPhoto")
        :detailStep==="sweetsPhoto"&&human&&typeof effectiveAnswers.wantsSweets!=="boolean"?t("publicOrder.quote.errorSweets")
        :detailStep==="questions"&&questionInvalid?t("publicOrder.builder.requiredAnswer",{label:questionInvalid.label}):"";
      if (problem) return setError(problem);
      setError("");
      setDetailIndex(currentDetailIndex + 1);
      scrollTop();
      return;
    }
    const problem = validateStep(step);
    if (problem) return setError(problem);
    goTo(Math.min(3, step + 1));
  }

  function back() {
    if (submitLock.current) return;
    setError("");
    if (step === 1 && currentDetailIndex > 0) {
      setDetailIndex(currentDetailIndex - 1);
      scrollTop();
      return;
    }
    goTo(Math.max(0, step - 1), step === 2 ? detailSteps.length - 1 : 0);
  }

  function addLine(line: PublicCartLine) {
    setLines((current) => {
      const existing = current.find((entry) => entry.key === line.key);
      if (!existing) return [...current, line];
      return current.map((entry) =>
        entry.key === line.key
          ? { ...entry, quantity: entry.quantity + line.quantity, notes: line.notes || entry.notes }
          : entry,
      );
    });
    setSheetItem(null);
    setError("");
  }

  function changeLineQty(key: string, delta: number) {
    if (submitLock.current) return;
    setLines((current) =>
      current
        .map((line) =>
          line.key === key ? { ...line, quantity: Math.max(0, line.quantity + delta) } : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }

  async function submit() {
    if (submitLock.current) return;
    for (const current of [0, 1, 2]) {
      const problem = validateStep(current);
      if (problem) {
        goTo(current);
        setError(problem);
        return;
      }
    }
    const guestsCount = guestCount;
    const payload: PublicOrderInput = {
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      items: lines.map((line) => ({
        itemId: line.item.id,
        name: line.item.name,
        quantity: line.quantity,
        unitPrice: cartLineUnitPrice(line),
        options: line.options.map((option) => ({
          label: option.label,
          priceDelta: option.priceDelta,
        })),
        notes: line.notes?.trim() || null,
      })),
      addons: selectedAddons.map((entry) => ({
        label: entry.addon.label,
        price: entry.addon.price,
        quantity: entry.quantity,
      })),
      scheduledFor: effectiveDate ? new Date(effectiveDate).toISOString() : null,
      fulfillment,
      address: fulfillment === "DELIVERY" ? address.trim() : null,
      notes: [notes.trim(),...summaryData.customQuestionLabels].filter(Boolean).join("\n").slice(0,2000)||null,
      guestsCount,
      eventType: effectiveEvent,
      inspirationPhotoUrl: effectiveAnswers.inspirationPhotoUrl?.trim() || null,
      wantsSweets: effectiveAnswers.wantsSweets ?? null,
      answers: structuredAnswers,
    };
    try {
      submitLock.current = true;
      setSubmitting(true);
      setError("");
      const result = await apiRequest<PublicOrderConfirmation>(
        `/public/stores/${encodeURIComponent(store.slug)}/orders`,
        { method: "POST", body: JSON.stringify(payload) },
      );
      setConfirmation(result);
      scrollTop();
    } catch (submitError) {
      const status = submitError instanceof ApiError ? submitError.status : 0;
      setError(
        t(
          status === 400 || status === 422
            ? "publicOrder.review.errorSubmitInvalid"
            : status === 409
              ? "publicOrder.review.errorSubmitConflict"
              : status === 429
                ? "publicOrder.review.errorSubmitRateLimit"
                : "publicOrder.review.errorSubmitNetwork",
        ),
      );
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  if (!config.enabled) {
    return (
      <Shell storeName={store.name}>
        <section className="mx-auto max-w-xl px-4 py-16 text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-[#193511] text-[#F89E09]">
            <CalendarClock className="size-7" />
          </span>
          <h1 className={`mt-5 text-3xl font-extrabold text-[#193511] ${displayFont}`}>
            {t("publicOrder.disabled.title")}
          </h1>
          <p className="mt-3 text-base leading-7 text-[#161916]/65">
            {t("publicOrder.disabled.body")}
          </p>
          {whatsappFallbackUrl && (
            <a
              href={whatsappFallbackUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex h-12 items-center gap-2 rounded-2xl bg-[#193511] px-5 font-extrabold text-white"
            >
              <MessageCircle className="size-5" /> {t("publicOrder.disabled.whatsapp")}
            </a>
          )}
        </section>
      </Shell>
    );
  }

  if (confirmation) {
    const summaryWithCode={...summaryData,code:confirmation.code,needsHuman:confirmedHuman};
    // Resumo do servidor é a fonte única (código, itens, sinal, motivo
    // humano) também no orçamento/casamento; o resumo local só entra se o
    // backend não devolver a URL.
    const whatsappUrl=confirmation.whatsappUrl??publicOrderWhatsappUrl(store.whatsapp,summaryWithCode);
    return (
      <Shell storeName={store.name}>
        <section className="mx-auto max-w-xl px-4 py-12 text-center" role="status">
          <CheckCircle2 className="mx-auto size-16 text-emerald-600" />
          <h1 className={`mt-4 text-3xl font-extrabold text-[#193511] ${displayFont}`}>
            {t(confirmedHuman ? "publicOrder.confirmation.humanTitle" : "publicOrder.confirmation.title")}
          </h1>
          <p className="mt-3 leading-7 text-[#161916]/65">
            {t(confirmedHuman?"publicOrder.quote.confirmation":"publicOrder.confirmation.body")}
          </p>
          <p className="mt-4 inline-block rounded-2xl bg-[#193511] px-5 py-3 text-lg font-black tracking-wide text-[#FBF2E4]">
            {t("publicOrder.confirmation.code", { code: confirmation.code })}
          </p>
          {!confirmedHuman&&<dl className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-2 text-center">
            {[
              [t("publicOrder.confirmation.total"), confirmation.total],
              [t("publicOrder.confirmation.deposit"), confirmation.depositAmount],
              [t("publicOrder.confirmation.remaining"), confirmation.remaining],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-2xl bg-white p-3 shadow-sm">
                <dt className="text-[11px] font-extrabold uppercase tracking-wide text-[#161916]/45">
                  {label}
                </dt>
                <dd className="mt-1 font-black text-[#193511]">
                  {formatCurrency(Number(value))}
                </dd>
              </div>
            ))}
          </dl>}
          {fulfillment === "DELIVERY" && address.trim() && store.address && (
            <label className="mx-auto mt-5 flex max-w-md cursor-pointer items-start gap-3 rounded-xl border border-[#193511]/15 bg-white p-3 text-left text-sm font-semibold text-[#193511]">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#193511]" checked={rememberRoute} onChange={(event) => setRememberRoute(event.target.checked)} />
              <span>{t("publicOrder.confirmation.rememberRoute")}<span className="mt-1 block text-xs font-medium leading-5 text-[#42574a]">{t("publicOrder.confirmation.rememberRouteHint")}</span></span>
            </label>
          )}
          <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:justify-center">
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className={confirmedHuman
                  ? "flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 text-lg font-black text-white shadow-lg shadow-emerald-600/25"
                  : "flex h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 font-extrabold text-white"}
              >
                <MessageCircle className={confirmedHuman ? "size-6" : "size-5"} /> {t("publicOrder.confirmation.whatsapp")}
              </a>
            )}
            <Link
              href={"/pedido/acompanhar/" + encodeURIComponent(confirmation.code)}
              prefetch={false}
              onClick={() => { if (rememberRoute && fulfillment === "DELIVERY" && store.address) rememberTrackingDestination(confirmation.code, address); }}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-[#193511]/15 bg-white px-5 font-extrabold text-[#193511]"
            >
              {t("publicOrder.confirmation.track")} <ChevronRight className="size-4" />
            </Link>
          </div>
          {!whatsappUrl && (
            <p role="alert" className="mx-auto mt-5 max-w-md rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold leading-6 text-amber-900">
              {t("publicOrder.confirmation.noWhatsapp")}
            </p>
          )}
          <p className="mt-5 text-sm font-semibold text-[#161916]/50">
            {t("publicOrder.review.noPaymentOnline")}
          </p>
        </section>
      </Shell>
    );
  }

  const stepLabels = [
    t("publicOrder.steps.choose"),
    t("publicOrder.steps.details"),
    t("publicOrder.steps.yourData"),
    t("publicOrder.steps.review"),
  ];
  const progress =
    ((step + (step === 1 ? (currentDetailIndex + 1) / detailSteps.length : step > 1 ? 1 : 0)) / 4) * 100;

  return (
    <Shell storeName={store.name}>
      <div ref={topRef} />
      {/* Hero: nome da loja é o gancho; logo Mangora uma vez, pequena. */}
      <header className="bg-[#193511] text-[#FBF2E4]">
        <div className="mx-auto max-w-6xl px-4 pb-5 pt-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#F89E09]">
              {t(`publicOrder.segment.${kind}`)}
            </span>
            <span className="rounded-xl bg-white px-2 py-1">
              <BrandLogo className="h-6" priority />
            </span>
          </div>
          <div className="mt-3 flex items-center gap-3 sm:mt-4">
            {store.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={store.logoUrl}
                alt={store.name}
                className="size-12 shrink-0 rounded-2xl object-cover ring-1 ring-[#F89E09]/60 sm:size-14"
              />
            ) : (
              <span
                aria-hidden
                className={`flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#F89E09] text-xl sm:size-14 font-extrabold text-[#193511] ${displayFont}`}
              >
                {store.name.trim().charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <h1 className={`text-2xl font-extrabold leading-tight break-words sm:text-3xl ${displayFont}`}>
                {store.name}
              </h1>
              <p className="mt-1 text-sm font-bold uppercase tracking-wider text-[#F89E09]">
                {t("publicOrder.hero.orderOnline")}
              </p>
            </div>
          </div>
          {step === 0 && config.welcomeMessage && (
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#FBF2E4]/85">
              {config.welcomeMessage}
            </p>
          )}
          <ul className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold sm:text-xs">
            {depositPercent > 0 && (
              <li className="rounded-full bg-[#F89E09] px-3 py-1.5 text-[#193511]">
                {t("publicOrder.hero.depositChip", { percent: depositPercent })}
              </li>
            )}
            <li className="rounded-full bg-white/10 px-3 py-1.5">
              {t("publicOrder.hero.noOnlinePayment")}
            </li>
            <li className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <ShieldCheck className="size-3.5 text-[#F89E09]" />
              {t("publicOrder.hero.storeConfirms")}
            </li>
            {config.capacityPerDay ? (
              <li className="rounded-full bg-white/10 px-3 py-1.5">
                {t("publicOrder.hero.capacityChip", { capacity: config.capacityPerDay })}
              </li>
            ) : null}
          </ul>
        </div>
      </header>

      {/* Progresso do fluxo guiado */}
      <div className="sticky top-0 z-20 border-b border-[#193511]/10 bg-[#FBF2E4]/95 backdrop-blur">
        <div className="mx-auto max-w-6xl px-3 py-2 sm:px-6 lg:px-8">
          <ol className="grid grid-cols-4 gap-1.5" aria-label={t("publicOrder.steps.progress", { current: step + 1, total: 4 })}>
            {stepLabels.map((label, index) => (
              <li key={label} className="min-w-0">
                <button
                  type="button"
                  disabled={submitting || index > step}
                  onClick={() => index < step && goTo(index)}
                  aria-current={index === step ? "step" : undefined}
                  className={`flex min-h-11 w-full flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1 text-[10px] font-bold leading-tight focus-visible:outline-2 focus-visible:outline-[#F89E09] enabled:cursor-pointer disabled:cursor-default sm:flex-row sm:gap-2 sm:text-sm ${
                    index === step
                      ? "bg-[#193511] text-[#FBF2E4]"
                      : index < step
                        ? "text-[#193511]"
                        : "text-[#161916]/35"
                  }`}
                >
                  <span
                    className={`flex size-5 items-center justify-center rounded-full text-[10px] ${
                      index < step ? "bg-emerald-600 text-white" : "bg-[#F89E09]/25"
                    }`}
                  >
                    {index < step ? <Check className="size-3" /> : index + 1}
                  </span>
                  <span className="text-center break-words">{label}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#193511]/10" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-[#F89E09] transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 pb-44 pt-5 sm:px-6 sm:pb-28 lg:px-8">
        {error && (
          <p ref={errorRef} id="public-order-error" role="alert" tabIndex={-1} className="mb-4 scroll-mt-28 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-800 focus:outline-none">
            {error}
          </p>
        )}

        <div className={step === 0 ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]" : "mx-auto max-w-2xl"}>
        <div className="min-w-0">
        {step === 0 && (
          <>
            {human&&<p role="status" className="mb-4 rounded-2xl bg-[#193511] p-4 text-sm font-bold text-[#FBF2E4]">{t("publicOrder.quote.pendingHint")}</p>}
            <section aria-labelledby="catalog-title" >
              <h2 id="catalog-title" className={`text-2xl font-extrabold text-[#193511] ${displayFont}`}>
                {t(`publicOrder.vocab.${kind}.catalog`)}
              </h2>
              {items.length === 0 ? (
                <div className="mt-4 rounded-3xl border-2 border-dashed border-[#193511]/15 bg-white/70 p-6 text-center">
                  <Package className="mx-auto size-8 text-[#F89E09]" />
                  <p className="mt-2 font-black text-[#193511]">{t("publicOrder.catalog.emptyTitle")}</p>
                  <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-[#161916]/60">
                    {t("publicOrder.catalog.emptyBody")}
                  </p>
                </div>
              ) : (
                <>
                  <div className="relative mt-4">
                    <label htmlFor="public-catalog-search" className="sr-only">{t("publicOrder.catalog.search")}</label>
                    <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-[#161916]/55" />
                    <input
                      id="public-catalog-search"
                      ref={searchRef}
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder={t("publicOrder.catalog.search")}
                      className={`${inputClass} pl-11 pr-14`}
                    />
                    {search && <button type="button" aria-label={t("publicOrder.catalog.clearSearch")} onClick={() => { setSearch(""); searchRef.current?.focus(); }} className="absolute right-1 top-1 grid size-10 cursor-pointer place-items-center rounded-xl text-[#193511] hover:bg-[#FBF2E4] focus-visible:outline-2 focus-visible:outline-[#F89E09]"><X size={18} /></button>}
                  </div>
                  {categories.length > 1 && (
                    <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label={t(`publicOrder.vocab.${kind}.catalog`)}>
                      {[null, ...categories.map((group) => group.category)].map((value) => (
                        <button
                          key={value ?? "all"}
                          type="button"
                          aria-pressed={category === value}
                          onClick={() => setCategory(value)}
                          className={`h-10 shrink-0 rounded-full px-4 text-sm font-extrabold ${
                            category === value
                              ? "bg-[#193511] text-[#FBF2E4]"
                              : "border border-[#193511]/15 bg-white text-[#193511]"
                          }`}
                        >
                          {value ?? t("publicOrder.catalog.all")}
                        </button>
                      ))}
                    </div>
                  )}
                  {visibleGroups.length === 0 && (
                    <div role="status" className="mt-5 rounded-2xl border border-[#193511]/12 bg-white p-5 text-center">
                      <p className="font-bold text-[#193511]">{t("publicOrder.catalog.noResults")}</p>
                      <button type="button" onClick={() => { setSearch(""); setCategory(null); searchRef.current?.focus(); }} className="mt-2 min-h-11 cursor-pointer rounded-xl px-4 font-bold text-[#193511] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#F89E09]">{t("publicOrder.catalog.clearFilters")}</button>
                    </div>
                  )}
                  {visibleGroups.map((group) => (
                    <div key={group.category} className="mt-7">
                      <h3 className="border-b border-[#193511]/12 pb-2 text-sm font-extrabold text-[#193511]">
                        {group.category}
                      </h3>
                      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                        {group.items.map((item) => {
                          const inCart = lines
                            .filter((line) => line.item.id === item.id)
                            .reduce((sum, line) => sum + line.quantity, 0);
                          return (
                            <li key={item.id} className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-[#193511]/10 bg-white p-3.5 sm:p-4">
                              <div className="flex min-w-0 items-start gap-3">
                                <div className="min-w-0 flex-1">
                                  <p className="break-words text-base font-extrabold leading-snug text-[#161916]">{item.name}</p>
                                  {item.description && <p className="mt-1 break-words text-sm leading-5 text-[#161916]/65">{item.description}</p>}
                                </div>
                                {item.imageUrl && <OrderItemImage key={item.imageUrl} src={item.imageUrl} className="size-20 sm:size-24" />}
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#193511]/8 pt-3">
                                <strong className="text-lg font-black tabular-nums text-[#193511]">{!quoteItem(item)&&item.price>0?formatCurrency(item.price):t("publicOrder.catalog.priceOnRequest")}</strong>
                                <div className="flex flex-wrap items-center gap-1">
                                  {item.options.length === 0 && (
                                    <button type="button" onClick={() => setSheetItem(item)} aria-label={`${t("publicOrder.catalog.customize")} ${item.name}`} className="grid size-11 cursor-pointer place-items-center rounded-xl border border-[#193511]/15 text-[#193511] hover:bg-[#FBF2E4] focus-visible:outline-2 focus-visible:outline-[#F89E09]"><Pencil className="size-4" aria-hidden /></button>
                                  )}
                                  <button type="button" onClick={() => item.options.length > 0 ? setSheetItem(item) : addLine({ key: cartLineKey(item.id, []), item, quantity: 1, options: [] })} className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-[#F89E09] px-3 text-sm font-extrabold text-[#193511] hover:bg-[#ed9605] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#193511]">
                                    <Plus className="size-4" aria-hidden /> {t(`publicOrder.vocab.${kind}.add`)}
                                    {inCart > 0 && <span className="rounded-full bg-[#193511] px-2 py-0.5 text-xs text-white">{inCart}</span>}
                                  </button>
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </>
              )}
            </section>

            {addons.length > 0 && (
              <section aria-labelledby="addons-title" className="mt-10">
                <h3 id="addons-title" className="text-lg font-black text-[#193511]">
                  {t("publicOrder.cart.addonsTitle")}
                </h3>
                <ul className="mt-3 divide-y divide-[#193511]/8 rounded-3xl bg-white px-4 shadow-sm">
                  {addons.map((addon) => (
                    <li key={addon.id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-[#161916]">{addon.label}</p>
                        <p className="text-sm font-semibold text-[#161916]/50">
                          {human?t("publicOrder.catalog.priceOnRequest"):formatCurrency(addon.price)}
                        </p>
                      </div>
                      <QtyControl
                        value={addonQty[addon.id] ?? 0}
                        label={addon.label}
                        decreaseLabel={t("publicOrder.catalog.decrease")}
                        increaseLabel={t("publicOrder.catalog.increase")}
                        onChange={(value) =>
                          setAddonQty((current) => ({ ...current, [addon.id]: value }))
                        }
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {!human && whatsappFallbackUrl && (
              <div className="mt-8 rounded-3xl bg-white p-5 shadow-sm">
                <p className="text-sm leading-6 text-[#161916]/65">
                  {config.personalizedRedirectText || t("publicOrder.event.personalizedFallback")}
                </p>
                <a
                  href={whatsappFallbackUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex h-11 items-center gap-2 rounded-2xl bg-[#193511] px-4 font-extrabold text-white"
                >
                  <MessageCircle className="size-5" /> {t("publicOrder.event.talkToAttendant")}
                </a>
              </div>
            )}
          </>
        )}

        {step === 1 && (
          <section aria-labelledby="details-title">
            <h2 id="details-title" className={`text-2xl font-extrabold text-[#193511] ${displayFont}`}>
              {t(`publicOrder.vocab.${kind}.details`)}
            </h2>
            {cakeGuide && (
              <p className="mt-2 rounded-2xl bg-[#F89E09]/15 px-4 py-3 text-sm font-bold leading-6 text-[#193511]">
                {t("publicOrder.details.missingInfoNotice")}
              </p>
            )}

            {detailStep === "event" && (
              <section aria-labelledby="event-title">
                <h2 id="event-title" className={`text-2xl font-extrabold text-[#193511] ${displayFont}`}>
                  {t("publicOrder.event.title")}
                </h2>
                <p className="mt-1 text-sm leading-6 text-[#161916]/60">
                  {t("publicOrder.event.subtitle")}
                </p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-labelledby="event-title">
                  {CONFECTIONERY_EVENT_TYPES.map((option) => {
                    const selected = eventType === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setEventType(option.value);
                          setError("");
                        }}
                        className={`rounded-3xl border-2 p-4 text-left transition focus-visible:outline-3 focus-visible:outline-[#F89E09] ${
                          selected
                            ? "border-[#F89E09] bg-white shadow-lg shadow-[#F89E09]/15"
                            : "border-[#193511]/10 bg-white/70 hover:border-[#F89E09]/60"
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-black text-[#193511]">
                            {t(`publicOrder.event.${option.value}.label`)}
                          </span>
                          <span className={`flex size-6 items-center justify-center rounded-full ${selected ? "bg-[#F89E09] text-[#193511]" : "bg-[#193511]/8 text-transparent"}`}>
                            <Check className="size-4" />
                          </span>
                        </span>
                        <span className="mt-1 block text-sm leading-5 text-[#161916]/55">
                          {t(`publicOrder.event.${option.value}.hint`)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {human && (
                  <div className="mt-4 rounded-3xl bg-[#193511] p-5 text-[#FBF2E4]">
                    <p className="flex items-center gap-2 font-black">
                      <Sparkles className="size-5 text-[#F89E09]" />
                      {t("publicOrder.event.humanTitle")}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-[#FBF2E4]/85">
                      {config.personalizedRedirectText || t("publicOrder.event.humanBody")}
                    </p>
                  </div>
                )}
              </section>
            )}


            {detailStep === "whenGuests" && (
              <div className="mt-6 space-y-5">
                {showDate&&<div>
                  <label htmlFor="scheduledFor" className={labelClass}>
                    {t(`publicOrder.vocab.${kind}.when`)}
                  </label>
                  <input
                    id="scheduledFor"
                      aria-invalid={error === t("publicOrder.review.errorWhen")}
                      aria-describedby={error === t("publicOrder.review.errorWhen") ? "public-order-error" : undefined}
                    type="datetime-local"
                    required={detailsNeedDate}
                    value={scheduledFor}
                    onChange={(event) => setScheduledFor(event.target.value)}
                    className={`${inputClass} mt-2`}
                  />
                </div>}
                <div>
                  <label htmlFor="guests" className={labelClass}>
                    <Users className="mr-1.5 inline size-4 text-[#F89E09]" />
                    {t("publicOrder.details.guests")}
                  </label>
                  <input
                    id="guests"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={100000}
                    required={human}
                    value={guests}
                    onChange={(event) => setGuests(event.target.value)}
                    className={`${inputClass} mt-2`}
                  />
                  <p className="mt-1.5 text-sm text-[#161916]/50">
                    {t("publicOrder.details.guestsHint")}
                  </p>
                </div>
              </div>
            )}

            {detailStep === "cake" && (
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <AnswerField id="cakeFloors" type="number" label={t("publicOrder.details.cakeFloors")} placeholder={t("publicOrder.quote.tiersPlaceholder")} value={answers.cakeFloors ?? ""} onChange={(value) => setAnswers({ ...answers, cakeFloors: value })} />
                <AnswerField id="cakeSize" label={t("publicOrder.details.cakeSize")} placeholder={t("publicOrder.details.cakeSizePlaceholder")} value={answers.cakeSize ?? ""} onChange={(value) => setAnswers({ ...answers, cakeSize: value })} />
                <AnswerField id="flavors" label={t("publicOrder.details.flavors")} placeholder={t("publicOrder.details.flavorsPlaceholder")} value={answers.flavors ?? ""} onChange={(value) => setAnswers({ ...answers, flavors: value })} />
                <AnswerField id="fillings" label={t("publicOrder.details.fillings")} placeholder={t("publicOrder.details.fillingsPlaceholder")} value={answers.fillings ?? ""} onChange={(value) => setAnswers({ ...answers, fillings: value })} />
                <AnswerField id="colorsTheme" label={t("publicOrder.details.colorsTheme")} placeholder={t("publicOrder.details.colorsThemePlaceholder")} value={answers.colorsTheme ?? ""} onChange={(value) => setAnswers({ ...answers, colorsTheme: value })} />
                <AnswerField id="nameOnCake" label={t("publicOrder.details.nameOnCake")} placeholder={t("publicOrder.details.nameOnCakePlaceholder")} value={answers.nameOnCake ?? ""} onChange={(value) => setAnswers({ ...answers, nameOnCake: value })} />
                {eventType === "BATIZADO" && (
                  <fieldset className="sm:col-span-2">
                    <legend className={labelClass}>{t("publicOrder.details.childGender")}</legend>
                    <div className="mt-2 flex gap-2">
                      {[
                        ["menino", t("publicOrder.details.boy")],
                        ["menina", t("publicOrder.details.girl")],
                      ].map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={answers.childGender === value}
                          onClick={() => setAnswers({ ...answers, childGender: value })}
                          className={`h-12 flex-1 rounded-2xl border-2 font-extrabold ${
                            answers.childGender === value
                              ? "border-[#F89E09] bg-white text-[#193511]"
                              : "border-[#193511]/12 bg-white/70 text-[#161916]/60"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}
              </div>
            )}

            {detailStep === "sweetsPhoto" && (
              <div className="mt-6 space-y-6">
                <div><label htmlFor="cake-model" className={labelClass}>{t("publicOrder.quote.model")}</label>
                <textarea id="cake-model" rows={3} maxLength={1000} value={answers.inspiration??""} onChange={event=>setAnswers({...answers,inspiration:event.target.value})} placeholder={t("publicOrder.quote.modelPlaceholder")} className="mt-2 w-full rounded-xl border border-[#193511]/25 bg-white p-3 text-base focus:ring-2 focus:ring-[#F89E09]"/>
                <p className="mt-1 text-sm text-[#42574a]">{t("publicOrder.quote.modelHint")}</p></div>
                <fieldset>
                  <legend className={labelClass}>{t("publicOrder.details.sweetsTitle")}</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {[
                      [false, t("publicOrder.details.onlyCake")],
                      [true, t("publicOrder.details.cakeAndSweets")],
                    ].map(([value, label]) => (
                      <button
                        key={String(value)}
                        type="button"
                        aria-pressed={answers.wantsSweets === value}
                        onClick={() => setAnswers({ ...answers, wantsSweets: value as boolean })}
                        className={`h-14 rounded-3xl border-2 px-4 text-left font-extrabold ${
                          answers.wantsSweets === value
                            ? "border-[#F89E09] bg-white text-[#193511] shadow-md shadow-[#F89E09]/15"
                            : "border-[#193511]/12 bg-white/70 text-[#161916]/60"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label htmlFor="inspiration" className={labelClass}>
                    <ImageIcon className="mr-1.5 inline size-4 text-[#F89E09]" />
                    {t("publicOrder.details.inspiration")}{" "}
                    <span className="font-semibold text-[#161916]/45">{t("publicOrder.details.optional")}</span>
                  </label>
                  <input
                    id="inspiration"
                    type="url"
                    inputMode="url"
                    placeholder={t("publicOrder.details.inspirationPlaceholder")}
                    value={answers.inspirationPhotoUrl ?? ""}
                    onChange={(event) =>
                      setAnswers({ ...answers, inspirationPhotoUrl: event.target.value })
                    }
                    className={`${inputClass} mt-2`}
                  />
                  <p className="mt-1.5 text-sm text-[#161916]/50">
                    {t("publicOrder.details.inspirationHint")}
                  </p>

                </div>
              </div>
            )}

            {detailStep === "device" && (
              <div className="mt-6">
                <label htmlFor="deviceProblem" className={labelClass}>
                  {t("publicOrder.details.deviceProblem")}
                </label>
                <textarea
                  id="deviceProblem"
                  rows={4}
                  placeholder={t("publicOrder.details.deviceProblemPlaceholder")}
                  value={answers.deviceProblem ?? ""}
                  onChange={(event) =>
                    setAnswers({ ...answers, deviceProblem: event.target.value })
                  }
                  className="mt-2 w-full resize-none rounded-2xl border border-[#193511]/15 bg-white p-4 text-base font-semibold outline-none focus:border-[#F89E09] focus:ring-4 focus:ring-[#F89E09]/20"
                />
              </div>
            )}

            {detailStep==="questions"&&<><p className="mt-4 text-sm font-semibold text-[#42574a]">{t("publicOrder.builder.customerHint")}</p><PublicOrderQuestionFields questions={visibleQuestions} values={structuredAnswers} onChange={(id,value)=>setCustomAnswers(current=>{const next={...current,[id]:value};const active=new Set(applicablePublicQuestions(configuredQuestions,effectiveEvent,chosenItems,next).map(q=>q.id));return Object.fromEntries(Object.entries(next).filter(([key])=>active.has(key)));})} showErrors={!!error}/></>}
            {detailStep === "whenFulfillment" && (
              <div className="mt-6 space-y-6">
                {!cakeGuide && showDate && (
                  <div>
                    <label htmlFor="scheduledFor2" className={labelClass}>
                      {t(`publicOrder.vocab.${kind}.when`)}{" "}
                      {!detailsNeedDate && (
                        <span className="font-semibold text-[#161916]/45">
                          {t("publicOrder.details.optional")}
                        </span>
                      )}
                    </label>
                    <input
                      id="scheduledFor2"
                      aria-invalid={error === t("publicOrder.review.errorWhen")}
                      aria-describedby={error === t("publicOrder.review.errorWhen") ? "public-order-error" : undefined}
                      type="datetime-local"
                      required={detailsNeedDate}
                      value={scheduledFor}
                      onChange={(event) => setScheduledFor(event.target.value)}
                      className={`${inputClass} mt-2`}
                    />
                  </div>
                )}
                {kind === "BEAUTY" && (
                  <AnswerField
                    id="professional"
                    label={t("publicOrder.details.professional")}
                    placeholder={t("publicOrder.details.professionalPlaceholder")}
                    value={answers.professionalPreference ?? ""}
                    onChange={(value) =>
                      setAnswers({ ...answers, professionalPreference: value })
                    }
                  />
                )}
                <fieldset>
                  <legend className={labelClass}>{t("publicOrder.details.fulfillment")}</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {fulfillmentOptions.map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={fulfillment === option}
                        onClick={() => setFulfillment(option)}
                        className={`h-14 rounded-3xl border-2 px-3 font-extrabold ${
                          fulfillment === option
                            ? "border-[#F89E09] bg-white text-[#193511] shadow-md shadow-[#F89E09]/15"
                            : "border-[#193511]/12 bg-white/70 text-[#161916]/60"
                        }`}
                      >
                        {t(
                          option === "DELIVERY"
                            ? "publicOrder.details.delivery"
                            : option === "PICKUP"
                              ? "publicOrder.details.pickup"
                              : "publicOrder.details.onSite",
                        )}
                      </button>
                    ))}
                  </div>
                </fieldset>
                {fulfillment === "DELIVERY" && (
                  <div>
                    <label htmlFor="address" className={labelClass}>
                      {t("publicOrder.details.address")}
                    </label>
                    <input
                      id="address"
                      aria-invalid={error === t("publicOrder.review.errorAddress")}
                      aria-describedby={error === t("publicOrder.review.errorAddress") ? "public-order-error" : undefined}
                      autoComplete="street-address"
                      placeholder={t("publicOrder.details.addressPlaceholder")}
                      value={address}
                      onChange={(event) => setAddress(event.target.value)}
                      className={`${inputClass} mt-2`}
                    />
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {step === 2 && (
          <section aria-labelledby="data-title">
            <h2 id="data-title" className={`text-2xl font-extrabold text-[#193511] ${displayFont}`}>
              {t("publicOrder.steps.yourData")}
            </h2>
            <div className="mt-6 space-y-5">
              <div>
                <label htmlFor="customerName" className={labelClass}>
                  {t("publicOrder.data.name")}
                </label>
                <input
                  id="customerName"
                      aria-invalid={error === t("publicOrder.review.errorName")}
                      aria-describedby={error === t("publicOrder.review.errorName") ? "public-order-error" : undefined}
                  autoComplete="name"
                  placeholder={t("publicOrder.data.namePlaceholder")}
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  className={`${inputClass} mt-2`}
                />
              </div>
              <div>
                <label htmlFor="customerPhone" className={labelClass}>
                  {t("publicOrder.data.phone")}
                </label>
                <input
                  id="customerPhone"
                      aria-invalid={error === t("publicOrder.review.errorPhone")}
                      aria-describedby={error === t("publicOrder.review.errorPhone") ? "public-order-error" : undefined}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder={t("publicOrder.data.phonePlaceholder")}
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  className={`${inputClass} mt-2`}
                />
                <p className="mt-1.5 text-sm text-[#161916]/50">
                  {t("publicOrder.data.privacyHint")}
                </p>
              </div>
              <div>
                <label htmlFor="notes" className={labelClass}>
                  {t("publicOrder.data.notes")}{" "}
                  <span className="font-semibold text-[#161916]/45">
                    {t("publicOrder.details.optional")}
                  </span>
                </label>
                <textarea
                  id="notes"
                  rows={3}
                  placeholder={t("publicOrder.data.notesPlaceholder")}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="mt-2 w-full resize-none rounded-2xl border border-[#193511]/15 bg-white p-4 text-base font-semibold outline-none focus:border-[#F89E09] focus:ring-4 focus:ring-[#F89E09]/20"
                />
              </div>
            </div>
          </section>
        )}

        {step === 3 && (
          <section aria-labelledby="review-title">
            <h2 id="review-title" className={`text-2xl font-extrabold text-[#193511] ${displayFont}`}>
              {t("publicOrder.review.title")}
            </h2>
            <div className="mt-5 space-y-3">
              <ReviewCard title={t("publicOrder.cart.title")} editLabel={t("publicOrder.steps.edit")} onEdit={() => goTo(0)}>
                {eventLabel && <p className="font-extrabold text-[#193511]">{eventLabel}</p>}
                <OrderCartItems hidePrices={human} lines={lines} addons={selectedAddons} onLineChange={changeLineQty} onAddonChange={(id, quantity) => setAddonQty((current) => ({ ...current, [id]: quantity }))} busy={submitting} />
              </ReviewCard>

              <ReviewCard title={t("publicOrder.steps.details")} editLabel={t("publicOrder.steps.edit")} onEdit={() => goTo(1)}>
                <ul className="space-y-1 text-sm font-semibold text-[#161916]/75">
                  {whenLabel && <li>{whenLabel}</li>}
                  {guestCount!==null && <li>{t("publicOrder.details.guests")}: {guestCount}</li>}
                  <li>
                    {fulfillmentLabel}
                    {fulfillment === "DELIVERY" && address ? ` — ${address}` : ""}
                  </li>
                  {effectiveAnswers.wantsSweets != null && (
                    <li>{effectiveAnswers.wantsSweets ? t("publicOrder.details.cakeAndSweets") : t("publicOrder.details.onlyCake")}</li>
                  )}
                  {effectiveAnswers.colorsTheme && <li>{t("publicOrder.details.colorsTheme")}: {effectiveAnswers.colorsTheme}</li>}
                  {effectiveAnswers.nameOnCake && <li>{t("publicOrder.details.nameOnCake")}: {effectiveAnswers.nameOnCake}</li>}
                  {effectiveAnswers.inspiration&&<li>{t("publicOrder.quote.model")}: {effectiveAnswers.inspiration}</li>}
                  {effectiveAnswers.inspirationPhotoUrl&&<li className="break-all">{t("publicOrder.details.inspiration")}: {effectiveAnswers.inspirationPhotoUrl}</li>}
                  {summaryData.customQuestionLabels.map((label,index)=><li key={index} className="break-words">{label}</li>)}
                </ul>
              </ReviewCard>

              <ReviewCard title={t("publicOrder.steps.yourData")} editLabel={t("publicOrder.steps.edit")} onEdit={() => goTo(2)}>
                <p className="text-sm font-bold">{customerName}</p>
                <p className="text-sm font-semibold text-[#161916]/60">{customerPhone}</p>
                {notes && <p className="mt-1 text-sm text-[#161916]/60">{notes}</p>}
              </ReviewCard>

              <div className="rounded-3xl bg-[#193511] p-5 text-[#FBF2E4]">
                {human?<><p className="text-lg font-black">{t("publicOrder.quote.pendingPrice")}</p><p className="mt-2 text-sm leading-6 text-[#FBF2E4]/85">{t("publicOrder.quote.pendingHint")}</p></>:<>
                <dl className="space-y-2 text-sm font-bold">
                  <div className="flex justify-between text-base">
                    <dt>{t("publicOrder.cart.total")}</dt>
                    <dd className="font-black">{formatCurrency(totals.total)}</dd>
                  </div>
                  {depositPercent > 0 && (
                    <div className="flex justify-between text-[#F89E09]">
                      <dt>{t("publicOrder.cart.deposit", { percent: depositPercent })}</dt>
                      <dd className="font-black">{formatCurrency(totals.deposit)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-white/15 pt-2">
                    <dt>{t("publicOrder.cart.remaining")}</dt>
                    <dd className="font-black">{formatCurrency(totals.remaining)}</dd>
                  </div>
                </dl>
                <p className="mt-3 text-xs leading-5 text-[#FBF2E4]/70">
                  {t("publicOrder.cart.estimatedNote")}
                </p></>}
              </div>

              <p className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold leading-6 text-[#161916]/65 shadow-sm">
                {t("publicOrder.review.noPaymentOnline")} {t("publicOrder.review.whatsappAfter")}
              </p>
              {error && whatsappFallbackUrl && (
                <a
                  href={whatsappFallbackUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-600 font-extrabold text-white"
                >
                  <MessageCircle className="size-5" /> {t("publicOrder.event.talkToAttendant")}
                </a>
              )}
            </div>
          </section>
        )}
        </div>
        {step === 0 && (
          <aside className="hidden rounded-2xl border border-[#193511]/12 bg-white p-5 lg:sticky lg:top-24 lg:block" aria-label={t("publicOrder.cart.title")}>
            <h2 className={`flex items-center gap-2 text-xl font-extrabold text-[#193511] ${displayFont}`}>
              <ShoppingBag className="size-5" aria-hidden /> {t("publicOrder.cart.title")}
            </h2>
            <p className="mt-1 text-sm font-semibold text-[#161916]/65">{t("publicOrder.cart.itemsCount", { count: totals.count })}</p>
            {totals.count === 0 ? (
              <p className="mt-5 rounded-xl bg-[#FBF2E4] p-4 text-sm text-[#193511]">{t("publicOrder.cart.empty")}</p>
            ) : (
              <ul className="mt-4 space-y-3 border-y border-dashed border-[#193511]/20 py-4 text-sm">
                {lines.map((line) => (
                  <li key={line.key} className="flex justify-between gap-3"><span className="min-w-0 break-words">{line.quantity}× {line.item.name}</span>{!human&&<strong className="shrink-0 tabular-nums">{formatCurrency(cartLineUnitPrice(line) * line.quantity)}</strong>}</li>
                ))}
                {selectedAddons.map(({ addon, quantity }) => (
                  <li key={addon.id} className="flex justify-between gap-3"><span className="min-w-0 break-words">{quantity}× {addon.label}</span>{!human&&<strong className="shrink-0 tabular-nums">{formatCurrency(addon.price * quantity)}</strong>}</li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap items-baseline justify-between gap-1 text-sm font-bold"><span>{t("publicOrder.cart.total")}</span><strong className="text-xl tabular-nums text-[#193511]">{human?t("publicOrder.quote.pendingPrice"):formatCurrency(totals.total)}</strong></div>
          </aside>
        )}
        </div>
      </main>

      {/* Barra fixa: total/sinal ao vivo + ação principal no polegar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#193511]/10 bg-white/97 shadow-[0_-8px_30px_rgba(25,53,17,0.12)] backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex sm:px-6 lg:px-8">
          {(step > 0 || detailIndex > 0) && (
            <button
              type="button"
              onClick={back}
              disabled={submitting}
              aria-label={t("publicOrder.steps.back")}
              className="flex h-11 cursor-pointer items-center gap-1 rounded-xl border border-[#193511]/15 px-3 font-bold text-[#193511] hover:bg-[#FBF2E4] focus-visible:outline-2 focus-visible:outline-[#F89E09] disabled:opacity-50"
            >
              <ArrowLeft className="size-4" />
              <span className="hidden sm:inline">{t("publicOrder.steps.back")}</span>
            </button>
          )}
          <div className={`min-w-0 flex-1 ${step === 0 ? "col-span-2" : ""}`}>
            <button type="button" disabled={submitting} onClick={() => setCartOpen(true)} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-1 text-left text-[#193511] hover:bg-[#FBF2E4] focus-visible:outline-2 focus-visible:outline-[#F89E09] disabled:cursor-default disabled:opacity-70" aria-haspopup="dialog">
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-xs font-bold"><ShoppingBag aria-hidden className="size-4" />{t("publicOrder.cart.title")}</span>
                <span className="block text-xs text-[#161916]/65" aria-live="polite">{t("publicOrder.cart.itemsCount", { count: totals.count })}</span>
              </span>
              <span className="max-w-[60%] break-words text-right text-xl font-extrabold leading-tight tabular-nums" aria-live="polite">{human?t("publicOrder.quote.pendingPrice"):formatCurrency(totals.total)}</span>
            </button>
          </div>
          {step < 3 ? (
            <button
              type="button"
              onClick={next}
              className="col-span-2 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F89E09] px-4 font-black text-[#193511] transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#193511] sm:w-auto"
            >
              {t(step === 0 ? "publicOrder.steps.nextDetails" : step === 2 ? "publicOrder.steps.nextReview" : currentDetailIndex === detailSteps.length - 1 ? "publicOrder.steps.nextData" : "publicOrder.steps.continue")} <ArrowRight className="size-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              aria-busy={submitting}
              onClick={() => void submit()}
              className="col-span-2 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#193511] px-4 font-black text-[#FBF2E4] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F89E09] disabled:cursor-wait disabled:opacity-60 sm:w-auto"
            >
              {submitting ? (
                <LoaderCircle className="size-5 animate-spin" />
              ) : (
                <Check className="size-5 text-[#F89E09]" />
              )}
              {submitting
                ? t("publicOrder.review.sending")
                : t(human ? "publicOrder.review.submitHuman" : "publicOrder.review.submit")}
            </button>
          )}
        </div>
      </div>

      {cartOpen && (
        <ModalDialog variant="public-order" title={t("publicOrder.cart.title")} onClose={() => setCartOpen(false)}>
          <OrderCartItems hidePrices={human} lines={lines} addons={selectedAddons} onLineChange={changeLineQty} onAddonChange={(id, quantity) => setAddonQty((current) => ({ ...current, [id]: quantity }))} />
          <div className="flex flex-wrap justify-between gap-2 border-t border-[#193511]/12 pt-4 font-bold"><span>{t("publicOrder.cart.total")}</span><strong className="text-xl tabular-nums">{human?t("publicOrder.quote.pendingPrice"):formatCurrency(totals.total)}</strong></div>
          <button type="button" onClick={() => setCartOpen(false)} className="min-h-12 w-full cursor-pointer rounded-xl bg-[#193511] px-4 font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-[#F89E09]">{t("publicOrder.cart.backToOrder")}</button>
        </ModalDialog>
      )}
      {sheetItem && (
        <ItemSheet
          item={sheetItem}
          hidePrices={quoteItem(sheetItem)}
          onClose={() => setSheetItem(null)}
          onAdd={addLine}
        />
      )}
    </Shell>
  );
}

function Shell({ storeName, children }: { storeName: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#FBF2E4] font-[family-name:var(--font-manrope)] text-[#161916]">
      {children}
      <footer className="border-t border-[#193511]/10 py-6 text-center text-xs font-semibold text-[#161916]/45">
        {storeName} · Mangora
      </footer>
    </div>
  );
}

function AnswerField({
  id,
  label,
  placeholder,
  value,
  onChange,
  type="text",
}: {
  id: string;
  type?: "text"|"number";
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        min={type==="number"?1:undefined}
        max={type==="number"?100:undefined}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${inputClass} mt-2`}
      />
    </div>
  );
}

function QtyControl({
  value,
  label,
  decreaseLabel,
  increaseLabel,
  onChange,
  disabled = false,
}: {
  value: number;
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <span className="flex shrink-0 items-center rounded-2xl border border-[#193511]/12 bg-[#FBF2E4] p-1">
      <button
        type="button"
        aria-label={`${decreaseLabel} ${label}`}
        disabled={disabled || value === 0}
        onClick={() => onChange(Math.max(0, value - 1))}
        className="flex size-10 cursor-pointer items-center justify-center rounded-lg font-black text-[#193511] hover:bg-white focus-visible:outline-2 focus-visible:outline-[#F89E09] disabled:cursor-default disabled:opacity-30"
      >
        <Minus className="size-4" />
      </button>
      <span className="w-7 text-center text-sm font-black" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        aria-label={`${increaseLabel} ${label}`}
        disabled={disabled}
        onClick={() => onChange(value + 1)}
        className="flex size-10 cursor-pointer items-center justify-center rounded-lg bg-[#F89E09] font-black text-[#193511] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-[#193511] disabled:opacity-30"
      >
        <Plus className="size-4" />
      </button>
    </span>
  );
}

function OrderItemImage({ src, className }: { src: string; className: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-xl bg-[#FBF2E4] text-[#193511]/60 ${className}`}><Package className="size-6" /></span>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" onError={() => setFailed(true)} className={`shrink-0 rounded-xl object-cover ${className}`} loading="lazy" />
  );
}

function OrderCartItems({ lines, addons, onLineChange, onAddonChange, busy = false, hidePrices=false }: {
  lines: PublicCartLine[];
  addons: { addon: PublicOrderAddon; quantity: number }[];
  onLineChange: (key: string, delta: number) => void;
  onAddonChange: (id: string, quantity: number) => void;
  busy?: boolean;
  hidePrices?: boolean;
}) {
  const t = useT();
  const { formatCurrency } = useFormatters();
  if (!lines.length && !addons.length) return <p className="text-sm text-[#161916]/65">{t("publicOrder.cart.empty")}</p>;
  return (
    <ul className="divide-y divide-[#193511]/10">
      {lines.map((line) => (
        <li key={line.key} className="grid gap-2 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="min-w-0 flex-1 break-words text-sm font-extrabold">{line.quantity}× {line.item.name}</span>
            {!hidePrices&&<strong className="shrink-0 text-sm font-black tabular-nums text-[#193511]">{formatCurrency(cartLineUnitPrice(line) * line.quantity)}</strong>}
          </div>
          {line.options.length > 0 && <p className="break-words text-xs text-[#161916]/70">{line.options.map((option) => option.label).join(", ")}</p>}
          {line.notes && <p className="break-words text-xs font-semibold text-amber-800">{line.notes}</p>}
          <div className="flex items-center justify-end gap-2">
            <QtyControl value={line.quantity} label={line.item.name} decreaseLabel={t("publicOrder.catalog.decrease")} increaseLabel={t("publicOrder.catalog.increase")} disabled={busy} onChange={(value) => onLineChange(line.key, value - line.quantity)} />
            <button type="button" disabled={busy} aria-label={`${t("publicOrder.cart.remove")} ${line.item.name}`} onClick={() => onLineChange(line.key, -line.quantity)} className="grid size-11 cursor-pointer place-items-center rounded-xl text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700 disabled:opacity-40"><Trash2 className="size-4" aria-hidden /></button>
          </div>
        </li>
      ))}
      {addons.map(({ addon, quantity }) => (
        <li key={addon.id} className="grid gap-2 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><span className="min-w-0 flex-1 break-words text-sm font-bold">{quantity}× {addon.label}</span>{!hidePrices&&<strong className="shrink-0 text-sm tabular-nums">{formatCurrency(addon.price * quantity)}</strong>}</div>
          <div className="flex justify-end"><QtyControl value={quantity} label={addon.label} decreaseLabel={t("publicOrder.catalog.decrease")} increaseLabel={t("publicOrder.catalog.increase")} disabled={busy} onChange={(value) => onAddonChange(addon.id, value)} /></div>
        </li>
      ))}
    </ul>
  );
}

function ReviewCard({
  title,
  editLabel,
  onEdit,
  children,
}: {
  title: string;
  editLabel: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-black uppercase tracking-[0.14em] text-[#849A55]">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`${editLabel} ${title}`}
          className="flex items-center gap-1 rounded-full bg-[#FBF2E4] px-3 py-1.5 text-xs font-extrabold text-[#193511]"
        >
          <Pencil className="size-3" /> {editLabel}
        </button>
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** Folha do item: opções/sabores por grupo, quantidade e observação. */
function ItemSheet({
  item,
  onClose,
  onAdd,
  hidePrices=false,
}: {
  item: PublicOrderItem;
  hidePrices?: boolean;
  onClose: () => void;
  onAdd: (line: PublicCartLine) => void;
}) {
  const t = useT();
  const { formatCurrency } = useFormatters();
  const [selected, setSelected] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");

  const groups = useMemo(() => {
    const map = new Map<string, PublicOrderItem["options"]>();
    for (const option of item.options) {
      const group = option.group?.trim() || t("publicOrder.cart.addonsTitle");
      map.set(group, [...(map.get(group) ?? []), option]);
    }
    return [...map.entries()];
  }, [item.options, t]);

  const chosen = item.options.filter((option) => selected.includes(option.id));
  const unitPrice =
    item.price + chosen.reduce((sum, option) => sum + option.priceDelta, 0);

  function toggle(optionId: string, group: string) {
    setSelected((current) => {
      if (current.includes(optionId)) return current.filter((id) => id !== optionId);
      if (isSingleChoiceGroup(group)) {
        const groupIds = item.options
          .filter((option) => (option.group?.trim() || "") === group)
          .map((option) => option.id);
        return [...current.filter((id) => !groupIds.includes(id)), optionId];
      }
      return [...current, optionId];
    });
  }

  return (
    <ModalDialog variant="public-order" title={item.name} onClose={onClose}>
        <div className="flex items-start gap-3">
          {item.imageUrl && <OrderItemImage key={item.imageUrl} src={item.imageUrl} className="size-24" />}
          <div className="min-w-0">
            {item.description && <p className="break-words text-sm leading-6 text-[#161916]/65">{item.description}</p>}
            <p className="text-xl font-extrabold tabular-nums text-[#193511]">{!hidePrices&&item.price>0?formatCurrency(item.price):t("publicOrder.catalog.priceOnRequest")}</p>
          </div>
        </div>
        {groups.length > 0 && (
          <p className="mt-4 text-xs font-black uppercase tracking-[0.14em] text-[#849A55]">
            {t("publicOrder.catalog.optionsTitle")}
          </p>
        )}
        {groups.map(([group, options]) => (
          <fieldset key={group} className="mt-4">
            <legend className={labelClass}>{group}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {options.map((option) => {
                const active = selected.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggle(option.id, group)}
                    className={`min-h-11 rounded-2xl border-2 px-3.5 py-2 text-left text-sm font-extrabold transition ${
                      active
                        ? "border-[#F89E09] bg-white text-[#193511] shadow-md shadow-[#F89E09]/20"
                        : "border-[#193511]/12 bg-white/70 text-[#161916]/65"
                    }`}
                  >
                    {option.label}
                    {!hidePrices && option.priceDelta !== 0 && (
                      <span className="ml-1.5 font-black text-[#849A55]">
                        {option.priceDelta > 0 ? "+" : ""}
                        {formatCurrency(option.priceDelta)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}

        <div className="mt-5">
          <label htmlFor="item-notes" className={labelClass}>
            {t("publicOrder.catalog.itemNotes")}
          </label>
          <input
            id="item-notes"
            placeholder={t("publicOrder.catalog.itemNotesPlaceholder")}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className={`${inputClass} mt-2`}
          />
        </div>

        <div className="mt-6 flex items-center gap-3">
          <QtyControl
            value={quantity}
            label={item.name}
            decreaseLabel={t("publicOrder.catalog.decrease")}
            increaseLabel={t("publicOrder.catalog.increase")}
            onChange={(value) => setQuantity(Math.max(1, value))}
          />
          <button
            type="button"
            onClick={() =>
              onAdd({
                key: cartLineKey(item.id, selected, notes),
                item,
                quantity,
                options: chosen,
                notes: notes.trim() || undefined,
              })
            }
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#193511] px-4 font-black text-[#FBF2E4]"
          >
            {t("publicOrder.catalog.confirmItem")} · {hidePrices?t("publicOrder.catalog.priceOnRequest"):formatCurrency(unitPrice * quantity)}
          </button>
        </div>
    </ModalDialog>
  );
}
