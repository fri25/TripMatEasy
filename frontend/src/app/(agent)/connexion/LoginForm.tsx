"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { HeaderThread } from "@/components/motion/Thread";
import { CTA } from "@/components/ui";
import { guideSeen, WelcomeGuide } from "@/components/WelcomeGuide";
import { ApiError, apiFetch, session } from "@/lib/api";
import { LangSwitch, useT } from "@/lib/lang";
import type { User } from "@/lib/types";

/** Connexion par numéro de téléphone + code OTP (CDC 4.1.1), reçu par SMS ou par e-mail selon le serveur. */
export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const t = useT();
  const [phone, setPhone] = useState("+229");
  const [byEmail, setByEmail] = useState(true);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code" | "profile" | "guide">("phone");
  const [profile, setProfile] = useState({ name: "", job_title: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cleanPhone = phone.replace(/\s/g, "");
  const who = { phone: cleanPhone, ...(byEmail && { email: email.trim() }) };

  useEffect(() => {
    apiFetch<{ email: boolean }>("/auth/options").then((o) => setByEmail(o.email), () => {});
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof ApiError ? Object.values(e.errors)[0]?.[0] ?? e.message : t("Connexion impossible. Réessayez.", "Cannot connect. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  const verify = (typed: string) =>
    run(async () => {
      const res = await apiFetch<{ token: string; user: User; profile_complete: boolean }>("/auth/verify", { method: "POST", json: { ...who, code: typed } });
      session.set(res.token);
      if (!res.profile_complete) setStep("profile");
      else if (!guideSeen()) setStep("guide");
      else router.replace(next);
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === "phone") {
      run(async () => {
        await apiFetch("/auth/otp", { method: "POST", json: who });
        setCode("");
        setStep("code");
      });
    } else if (step === "code") {
      verify(code);
    } else {
      run(async () => {
        await apiFetch("/me", { method: "PUT", json: profile });
        // Première connexion sur ce téléphone : le guide avant de reprendre là où on allait
        if (!guideSeen()) setStep("guide");
        else router.replace(next);
      });
    }
  };

  // Code complet (tapé ou rempli par le téléphone) : on vérifie sans attendre le bouton
  function typeCode(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && digits !== code && !busy) verify(digits);
  }

  if (step === "guide") return <WelcomeGuide onDone={() => router.replace(next)} />;

  const field = "h-15 w-full rounded-[22px] border-2 border-transparent bg-white px-5 text-lg font-bold shadow-card outline-none transition-colors placeholder:font-normal placeholder:text-muted focus:border-clay lg:bg-sand lg:shadow-none";
  const title = step === "profile" ? t("Votre profil", "Your profile") : step === "code" ? t("Le code reçu", "Your code") : t("Bienvenue", "Welcome");

  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2 lg:items-stretch">
      <div className="bg-weave relative isolate flex h-[34vh] min-h-[230px] flex-col items-center justify-center overflow-hidden px-6 pb-8 text-white lg:h-auto lg:pb-0">
        <HeaderThread className="top-[8%] left-1/2 -z-10 w-[640px] -translate-x-[54%] opacity-25 lg:top-1/4 lg:w-[980px]" />
        <Logo tone="light" draw="connexion" className="h-24 w-auto lg:h-40" />
        <LangSwitch tone="light" className="absolute! top-5 right-5" />
      </div>

      <form onSubmit={submit} className="relative z-10 -mt-9 flex flex-1 flex-col overflow-hidden rounded-t-[36px] bg-sand px-5 pt-9 pb-10 lg:mt-0 lg:justify-center lg:rounded-none lg:bg-white lg:px-16 lg:py-20">
        <div key={step} className="flex flex-col gap-5 lg:mx-auto lg:w-full lg:max-w-md" style={{ animation: `${step === "phone" ? "tz-from-left" : "tz-from-right"} 0.55s var(--ease-soft) both` }}>
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-2xl leading-tight lg:text-display">{title}</h1>
            <p className="text-base leading-relaxed text-muted">
              {step === "phone" && (byEmail
                ? t("Saisissez votre numéro et votre e-mail : vous recevrez un code par e-mail.", "Enter your phone number and email: you will get a code by email.")
                : t("Saisissez votre numéro : vous recevrez un code par SMS.", "Enter your phone number: you will get a code by SMS."))}
              {step === "code" && (byEmail
                ? t(`Code envoyé à ${email.trim()}. Regardez aussi dans les indésirables (spam).`, `Code sent to ${email.trim()}. Check your spam folder too.`)
                : `${t("Code envoyé au", "Code sent to")} ${phone}.`)}
              {step === "profile" && t("Votre nom figure sur vos reçus et aide le vendeur à vous reconnaître.", "Your name appears on your receipts and helps the seller recognise you.")}
            </p>
          </div>

          {step === "phone" && (
            <label className="flex flex-col gap-2">
              <span className="text-base font-bold">{t("Numéro de téléphone", "Phone number")}</span>
              <input type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className={`${field} tabular-nums`} />
            </label>
          )}
          {step === "phone" && byEmail && (
            <label className="flex flex-col gap-2">
              <span className="text-base font-bold">{t("Adresse e-mail", "Email address")}</span>
              <input type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
            </label>
          )}
          {step === "code" && <CodeInput value={code} onChange={typeCode} label={t("Code reçu", "Code received")} wrong={!!error} />}
          {step === "profile" && (
            <>
              <label className="flex flex-col gap-2">
                <span className="text-base font-bold">{t("Nom complet", "Full name")}</span>
                <input autoComplete="name" required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className={field} />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-base font-bold">{t("Fonction (facultatif, pour les missions)", "Job title (optional)")}</span>
                <input autoComplete="organization-title" value={profile.job_title} onChange={(e) => setProfile({ ...profile, job_title: e.target.value })} className={field} />
              </label>
            </>
          )}

          {error && <p key={error} role="alert" className="shake text-base font-bold text-flame">{error}</p>}

          <button type="submit" disabled={busy} className={`${CTA} h-16! text-lg!`}>
            {busy ? t("Un instant…", "One moment…") : step === "phone" ? t("Recevoir le code", "Get the code") : step === "code" ? t("Valider", "Confirm") : t("Continuer", "Continue")}
          </button>
          {step === "code" && (
            <button type="button" onClick={() => (setError(null), setStep("phone"))} className="press min-h-11 text-base font-bold text-forest underline underline-offset-4">
              {byEmail ? t("Changer de numéro ou d'adresse", "Change number or address") : t("Changer de numéro", "Change number")}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

/**
 * Six cases pour le code, mais un seul vrai champ par-dessus : le remplissage automatique du
 * SMS, le collage et les lecteurs d'écran marchent comme d'habitude.
 */
function CodeInput({ value, onChange, label, wrong }: { value: string; onChange: (v: string) => void; label: string; wrong: boolean }) {
  return (
    <div className={`relative ${wrong ? "shake" : ""}`}>
      <div aria-hidden className="grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className={`flex aspect-[4/5] items-center justify-center rounded-t-[22px] rounded-b-[14px] border-2 bg-white font-display text-2xl font-black shadow-card transition-[border-color,translate] duration-300 ease-spring lg:bg-sand lg:shadow-none ${wrong ? "border-flame" : i === value.length ? "-translate-y-1 border-clay" : value[i] ? "border-forest" : "border-transparent"}`}
          >
            {value[i] && <span style={{ animation: "tz-digit 0.35s var(--ease-soft)" }}>{value[i]}</span>}
          </span>
        ))}
      </div>
      <input
        aria-label={label}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        required
        autoFocus
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 size-full bg-transparent text-base text-transparent caret-transparent outline-none"
      />
    </div>
  );
}
