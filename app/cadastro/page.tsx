"use client";

import { usePreferredCountry } from "@/lib/regional/use-preferred-country";
import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Building2, Check, CheckCircle2, Eye, EyeOff, Globe2, LoaderCircle, LockKeyhole, Mail, Phone, ShieldCheck, TicketPercent, User, type LucideIcon } from "lucide-react";
import AuthVisualPanel from "@/components/auth/AuthVisualPanel";
import { useT } from "@/i18n/provider";
import BrandLogo from "@/components/brand/BrandLogo";
import { notifyContextChanged } from "@/lib/auth/unit-scope";
import { apiRequest } from "@/lib/api/client";
import { setUserProperties, track } from "@/lib/analytics";
import type { AuthSession } from "@/lib/auth/types";
import { marketCountries } from "@/lib/international";
import SegmentPicker from "@/components/segments/SegmentPicker";
import type { SegmentKey } from "@/lib/segments";

const TRIAL_PLANS = { start: "Start", business: "Business", premium: "Premium" } as const;
type TrialPlan = keyof typeof TRIAL_PLANS;

export default function CadastroPage() {
  const t = useT();
  const started = useRef(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [fields, setFields] = useState({ name: "", companyName: "", segment: "", phone: "", email: "", password: "", passwordConfirmation: "", couponCode: "" });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [country, setCountry] = usePreferredCountry();
  // Plano escolhido na landing (?plan=business): preservado e mostrado aqui,
  // e enviado no cadastro para o teste de 7 dias começar no plano certo.
  const [selectedPlan, setSelectedPlan] = useState<TrialPlan | null>(null);
  useEffect(() => {
    const plan = new URLSearchParams(window.location.search).get("plan")?.toLowerCase();
    if (plan && plan in TRIAL_PLANS) setSelectedPlan(plan as TrialPlan);
  }, []);

  const setField = (name: keyof typeof fields) => (event: { target: { value: string } }) =>
    setFields((current) => ({ ...current, [name]: event.target.value }));

  const passwordChecks = [
    { key: "passwordCheckLength", ok: fields.password.length >= 8 && fields.password.length <= 128 },
    { key: "passwordCheckLower", ok: /[a-z]/.test(fields.password) },
    { key: "passwordCheckUpper", ok: /[A-Z]/.test(fields.password) },
    { key: "passwordCheckNumber", ok: /\d/.test(fields.password) },
  ];
  const passwordValid = passwordChecks.every((check) => check.ok);

  function goToCompanyStep() {
    setError("");
    if (!fields.name.trim()) return setError(t("publicPages.register.nameRequired"));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) return setError(t("publicPages.register.emailInvalid"));
    if (!passwordValid) return setError(t("publicPages.register.passwordRule"));
    if (fields.password !== fields.passwordConfirmation) return setError(t("publicPages.register.passwordMismatch"));
    setStep(2);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) return goToCompanyStep();
    setError("");
    setSuccess(false);
    if (!fields.segment) return setError("Escolha qual é o seu negócio para continuar.");
    if (!acceptedTerms) return setError(t("publicPages.register.acceptTermsRequired"));

    const registerData = {
      name: fields.name.trim(),
      companyName: fields.companyName.trim(),
      segment: fields.segment,
      phone: fields.phone.trim(),
      email: fields.email.trim().toLowerCase(),
      password: fields.password,
      couponCode: fields.couponCode.trim().toUpperCase() || undefined,
      plan: selectedPlan ? selectedPlan.toUpperCase() : undefined,
      acceptedTerms,
      country,
    };

    try {
      setLoading(true);
      const session = await apiRequest<AuthSession>("/auth/register", { method: "POST", body: JSON.stringify(registerData) });
      notifyContextChanged();
      track("signup_completed");
      setUserProperties({ logged_in: "true", signup: "completed" });
      setSuccess(true);
      await new Promise((resolve) => setTimeout(resolve, 450));
      window.location.replace(session.security.nextStep ? "/seguranca-da-conta" : "/dashboard");
    } catch (registrationError) {
      setError(registrationError instanceof Error ? registrationError.message : t("publicPages.register.error"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main onChange={() => { if (!started.current) { started.current = true; track("signup_started"); } }} className="mangora-signup min-h-screen bg-[#fff8ea] font-[family-name:var(--font-manrope)] text-[#123d2b]">
      <div className="grid min-h-screen lg:grid-cols-[0.78fr_1.22fr] xl:grid-cols-[0.92fr_1.08fr]">
        <AuthVisualPanel variant="register" />

        <section className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-7 sm:px-8 lg:px-9 xl:px-14">
          <div className="absolute -right-20 top-8 size-72 rounded-full bg-[#ffb21a]/15 blur-3xl" />
          <div className="absolute bottom-0 left-0 size-56 rounded-full bg-[#147a45]/10 blur-3xl" />
          <div className="relative w-full max-w-[46rem]">
            <div className="mb-6 flex items-center justify-between lg:hidden">
              <Link href="/" aria-label={t("landing.nav.home")}><BrandLogo className="h-9" priority /></Link>
              <Link href="/" aria-label={t("publicPages.register.backHome")} className="flex size-11 items-center justify-center rounded-xl border-2 border-[#123d2b]/15 bg-white text-[#123d2b]"><ArrowLeft className="size-4" /></Link>
            </div>

            <div className="mb-4 hidden items-center justify-between lg:flex">
              <Link href="/" className="flex items-center gap-2 text-xs font-extrabold text-[#597064] transition hover:text-[#ff6b1a]"><ArrowLeft className="size-4" />{t("publicPages.register.backHome")}</Link>
              <p className="text-xs font-semibold text-[#597064]">{t("publicPages.register.hasAccount")} <Link href="/login" className="font-extrabold text-[#147a45] hover:text-[#ff6b1a]">{t("publicPages.register.loginLink")}</Link></p>
            </div>

            <div className="rounded-[2rem] border-2 border-[#123d2b] bg-white p-5 shadow-[7px_8px_0_#ffb21a] sm:p-7 xl:p-8">
              <div className="flex items-start justify-between gap-5">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-[#ff6b1a]">{t("publicPages.register.trialChip")}</p>
                  <h1 className="mt-2 font-[family-name:var(--font-bricolage)] text-3xl font-extrabold leading-none tracking-[-0.045em] text-[#123d2b] sm:text-4xl xl:text-[2.75rem]">{t("publicPages.register.title")}</h1>
                  <p className="mt-2 text-sm font-medium leading-6 text-[#597064]">{t("publicPages.register.subtitle")}</p>
                  {selectedPlan && <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#dff4e7] px-3 py-1 text-xs font-extrabold text-[#147a45]"><Check className="size-3.5" aria-hidden="true" />{t("publicPages.register.selectedPlan", { plan: TRIAL_PLANS[selectedPlan] })}</p>}
                </div>
                <span className="hidden size-12 shrink-0 rotate-6 items-center justify-center rounded-2xl bg-[#dff4e7] text-[#147a45] sm:flex"><ShieldCheck className="size-6" /></span>
              </div>

              <form onSubmit={handleSubmit} className="mt-5">
                <ol className="mb-4 flex items-center gap-2" aria-label={t("publicPages.register.stepOf", { current: step, total: 2 })}>
                  {[t("publicPages.register.stepAccount"), t("publicPages.register.stepCompany")].map((label, index) => {
                    const stepNumber = index + 1;
                    const active = step === stepNumber;
                    const done = step > stepNumber;
                    return (
                      <li key={label} aria-current={active ? "step" : undefined} className={`flex flex-1 items-center gap-2 rounded-xl border-2 px-3 py-2 text-xs font-extrabold ${active ? "border-[#ff6b1a] bg-[#fff0dd] text-[#a93a05]" : done ? "border-[#147a45]/40 bg-[#dff4e7] text-[#147a45]" : "border-[#123d2b]/10 bg-[#fffdf7] text-[#789083]"}`}>
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-current/10">{done ? <Check className="size-3.5" /> : stepNumber}</span>
                        {label}
                      </li>
                    );
                  })}
                </ol>

                {step === 1 ? (
                  <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
                    <div className="sm:col-span-2"><InputField id="name" name="name" label={t("publicPages.register.nameLabel")} type="text" placeholder={t("publicPages.register.namePlaceholder")} autoComplete="name" icon={User} value={fields.name} onChange={setField("name")} /></div>
                    <div className="sm:col-span-2"><InputField id="email" name="email" label={t("publicPages.register.emailLabel")} type="email" placeholder={t("publicPages.register.emailPlaceholder")} autoComplete="email" icon={Mail} value={fields.email} onChange={setField("email")} /></div>
                    <PasswordField id="password" name="password" label={t("publicPages.register.passwordLabel")} placeholder={t("publicPages.register.passwordPlaceholder")} visible={showPassword} onToggle={() => setShowPassword((current) => !current)} value={fields.password} onChange={setField("password")} />
                    <PasswordField id="passwordConfirmation" name="passwordConfirmation" label={t("publicPages.register.passwordConfirmationLabel")} placeholder={t("publicPages.register.passwordConfirmationPlaceholder")} visible={showPasswordConfirmation} onToggle={() => setShowPasswordConfirmation((current) => !current)} value={fields.passwordConfirmation} onChange={setField("passwordConfirmation")} />
                    <ul className="grid grid-cols-2 gap-x-3 gap-y-1 sm:col-span-2" aria-label={t("publicPages.register.passwordRule")}>
                      {passwordChecks.map((check) => (
                        <li key={check.key} className={`flex items-center gap-1.5 text-[11px] font-bold ${check.ok ? "text-[#147a45]" : "text-[#789083]"}`}>
                          <Check className={`size-3.5 shrink-0 ${check.ok ? "" : "opacity-30"}`} aria-hidden="true" />
                          {t(`publicPages.register.${check.key}`)}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
                    <InputField id="companyName" name="companyName" label={t("publicPages.register.companyLabel")} type="text" placeholder={t("publicPages.register.companyPlaceholder")} autoComplete="organization" icon={Building2} value={fields.companyName} onChange={setField("companyName")} />
                    <div className="sm:col-span-2">
                      <p className="mb-1.5 text-xs font-extrabold text-[#315847]">Qual é o seu negócio?</p>
                      <SegmentPicker value={(fields.segment || null) as SegmentKey | null} onChange={(segment) => setFields((current) => ({ ...current, segment }))} />
                    </div>
                    <div><FieldLabel htmlFor="country">{t("publicPages.register.countryLabel")}</FieldLabel><div className="relative"><Globe2 className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#6a7d73]" /><select id="country" name="country" value={country} onChange={(event) => { setCountry(event.target.value); }} className="h-11 w-full appearance-none rounded-xl border-2 border-[#123d2b]/15 bg-[#fffdf7] pl-10 pr-8 text-sm font-semibold text-[#123d2b] outline-none transition focus:border-[#ff6b1a] focus:bg-white focus:ring-4 focus:ring-[#ffb21a]/20">{marketCountries.map((item) => <option key={item.country} value={item.country}>{item.label} — {item.currency}</option>)}</select></div><p className="mt-1 text-[10px] font-medium text-[#6a7d73]">{t("publicPages.register.countryHint")}</p></div>
                    <InputField id="phone" name="phone" label={t("publicPages.register.phoneLabel")} type="tel" placeholder={t("publicPages.register.phonePlaceholder")} autoComplete="tel" icon={Phone} value={fields.phone} onChange={setField("phone")} />
                    <div className="sm:col-span-2">
                      {couponOpen ? (
                        <><FieldLabel htmlFor="couponCode">{t("publicPages.register.couponLabel")}</FieldLabel><div className="relative"><TicketPercent className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#6a7d73]" /><input id="couponCode" name="couponCode" maxLength={32} pattern="[A-Za-z0-9_-]{3,32}" placeholder={t("publicPages.register.couponPlaceholder")} autoComplete="off" value={fields.couponCode} onChange={setField("couponCode")} className="h-11 w-full rounded-xl border-2 border-[#123d2b]/15 bg-[#fffdf7] pl-10 pr-3 text-sm font-semibold uppercase text-[#123d2b] outline-none transition placeholder:normal-case placeholder:text-[#789083] focus:border-[#ff6b1a] focus:bg-white focus:ring-4 focus:ring-[#ffb21a]/20" /></div><p className="mt-1 text-[10px] font-medium text-[#6a7d73]">{t("publicPages.register.couponHint")}</p></>
                      ) : (
                        <button type="button" onClick={() => setCouponOpen(true)} className="flex items-center gap-1.5 text-xs font-extrabold text-[#147a45] transition hover:text-[#ff6b1a]"><TicketPercent className="size-4" />{t("publicPages.register.couponToggle")}</button>
                      )}
                    </div>
                  </div>
                )}

                {error && <div role="alert" className="mt-3 rounded-xl border-2 border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">{error}</div>}
                {success && <div role="status" className="mt-3 flex items-center gap-2 rounded-xl border-2 border-green-200 bg-green-50 px-4 py-2.5 text-xs font-bold text-green-700"><CheckCircle2 className="size-4 shrink-0" />{t("publicPages.register.success")}</div>}

                {step === 2 && (
                  <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs font-semibold leading-5 text-[#597064]"><input type="checkbox" name="acceptedTerms" required checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} className="mt-0.5 size-4 shrink-0 rounded border-[#123d2b]/30 accent-[#147a45]" /><span>{t("publicPages.register.acceptPrefix")} <Link href="/termos" className="font-extrabold text-[#147a45] hover:text-[#ff6b1a]">{t("publicPages.register.terms")}</Link> e <Link href="/privacidade" className="font-extrabold text-[#147a45] hover:text-[#ff6b1a]">{t("publicPages.register.privacy")}</Link>.</span></label>
                )}

                <div className="mt-4 flex gap-3">
                  {step === 2 && (
                    <button type="button" onClick={() => { setError(""); setStep(1); }} className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#123d2b]/15 px-4 text-sm font-extrabold text-[#315847] transition hover:bg-[#fff8ea]"><ArrowLeft className="size-4" />{t("publicPages.register.backStep")}</button>
                  )}
                  <button type="submit" disabled={loading} className="group flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#ff6b1a] px-5 text-sm font-extrabold text-white shadow-[0_5px_0_#c9460b] transition hover:-translate-y-0.5 hover:shadow-[0_7px_0_#c9460b] focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#ffb21a] disabled:cursor-not-allowed disabled:opacity-65 disabled:hover:translate-y-0">{loading ? <><LoaderCircle className="size-4 animate-spin" />{t("publicPages.register.submitting")}</> : step === 1 ? <>{t("publicPages.register.continueStep")}<ArrowRight className="size-4 transition group-hover:translate-x-1" /></> : <>{t("publicPages.register.submit")}<ArrowRight className="size-4 transition group-hover:translate-x-1" /></>}</button>
                </div>
                <p className="mt-3 text-center text-[11px] font-semibold leading-5 text-[#6a7d73]">{t("publicPages.register.noCardNote")}</p>
              </form>

              <p className="mt-4 text-center text-xs font-semibold text-[#6a7d73] lg:hidden">{t("publicPages.register.mobileHasAccount")} <Link href="/login" className="font-extrabold text-[#147a45]">{t("publicPages.register.mobileLoginLink")}</Link></p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

type InputFieldProps = { id: string; name: string; label: string; type: "text" | "email" | "tel"; placeholder: string; autoComplete: string; icon: LucideIcon; value: string; onChange: (event: { target: { value: string } }) => void };

function InputField({ id, name, label, type, placeholder, autoComplete, icon: Icon, value, onChange }: InputFieldProps) {
  return <div><FieldLabel htmlFor={id}>{label}</FieldLabel><div className="relative"><Icon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#6a7d73]" /><input id={id} name={name} type={type} required autoComplete={autoComplete} placeholder={placeholder} value={value} onChange={onChange} className="h-11 w-full rounded-xl border-2 border-[#123d2b]/15 bg-[#fffdf7] pl-10 pr-3 text-sm font-semibold text-[#123d2b] outline-none transition placeholder:font-medium placeholder:text-[#789083] focus:border-[#ff6b1a] focus:bg-white focus:ring-4 focus:ring-[#ffb21a]/20" /></div></div>;
}

type PasswordFieldProps = { id: string; name: string; label: string; placeholder: string; visible: boolean; onToggle: () => void; value: string; onChange: (event: { target: { value: string } }) => void };

function PasswordField({ id, name, label, placeholder, visible, onToggle, value, onChange }: PasswordFieldProps) {
  const t = useT();
  return <div><FieldLabel htmlFor={id}>{label}</FieldLabel><div className="relative"><LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#6a7d73]" /><input id={id} name={name} type={visible ? "text" : "password"} required minLength={8} maxLength={128} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}" title={t("publicPages.register.passwordRule")} autoComplete="new-password" placeholder={placeholder} value={value} onChange={onChange} className="h-11 w-full rounded-xl border-2 border-[#123d2b]/15 bg-[#fffdf7] pl-10 pr-11 text-sm font-semibold text-[#123d2b] outline-none transition placeholder:font-medium placeholder:text-[#789083] focus:border-[#ff6b1a] focus:bg-white focus:ring-4 focus:ring-[#ffb21a]/20" /><button type="button" onClick={onToggle} aria-label={visible ? t("publicPages.login.hidePassword") : t("publicPages.login.showPassword")} className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#6a7d73] transition hover:bg-[#fff0dd] hover:text-[#ff6b1a]">{visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div></div>;
}

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return <label htmlFor={htmlFor} className="mb-1 block text-xs font-extrabold text-[#315847]">{children}</label>;
}
