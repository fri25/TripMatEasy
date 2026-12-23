"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogoMark } from "@/components/Logo";
import { guideSeen, WelcomeGuide } from "@/components/WelcomeGuide";
import { ApiError, apiFetch, session } from "@/lib/api";
import { LangSwitch, useT } from "@/lib/lang";
import type { User } from "@/lib/types";

/** Connexion par numéro de téléphone + code OTP (CDC 4.1.1). */
export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const t = useT();
  const [phone, setPhone] = useState("+229");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code" | "profile" | "guide">("phone");
  const [profile, setProfile] = useState({ name: "", job_title: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cleanPhone = phone.replace(/\s/g, "");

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

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === "phone") {
      run(async () => {
        await apiFetch("/auth/otp", { method: "POST", json: { phone: cleanPhone } });
        setStep("code");
      });
    } else if (step === "code") {
      run(async () => {
        const res = await apiFetch<{ token: string; user: User; profile_complete: boolean }>("/auth/verify", { method: "POST", json: { phone: cleanPhone, code } });
        session.set(res.token);
        if (!res.profile_complete) setStep("profile");
        else if (!guideSeen()) setStep("guide");
        else router.replace(next);
      });
    } else {
      run(async () => {
        await apiFetch("/me", { method: "PUT", json: profile });
        // Première connexion sur ce téléphone : le guide avant de reprendre là où on allait
        if (!guideSeen()) setStep("guide");
        else router.replace(next);
      });
    }
  };

  if (step === "guide") return <WelcomeGuide onDone={() => router.replace(next)} />;

  const field = "h-[50px] rounded-[14px] border-2 border-sand-deep bg-white px-3.5 text-base font-medium outline-none focus:border-clay";

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4 px-5 pt-10 lg:mx-auto lg:my-12 lg:w-full lg:max-w-md lg:flex-none lg:rounded-3xl lg:bg-white lg:p-10 lg:shadow-float">
      <div className="flex items-center justify-between">
        <LogoMark className="size-14" />
        <LangSwitch />
      </div>
      <h1 className="font-display text-2xl font-semibold">
        {step === "profile" ? t("Votre profil", "Your profile") : t("Connexion", "Sign in")}
      </h1>
      <p className="text-sm text-muted">
        {step === "phone" && t("Saisissez votre numéro : vous recevrez un code par SMS.", "Enter your phone number: you will get a code by SMS.")}
        {step === "code" && `${t("Code envoyé au", "Code sent to")} ${phone}.`}
        {step === "profile" && t("Votre nom figure sur vos reçus et aide le vendeur à vous reconnaître.", "Your name appears on your receipts and helps the seller recognise you.")}
      </p>

      {step === "phone" && (
        <input aria-label={t("Numéro de téléphone", "Phone number")} type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className={field} />
      )}
      {step === "code" && (
        <input aria-label={t("Code reçu", "Code received")} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} className={`${field} tracking-[0.4em]`} />
      )}
      {step === "profile" && (
        <>
          <input aria-label={t("Nom complet", "Full name")} placeholder={t("Nom complet", "Full name")} required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className={field} />
          <input aria-label={t("Fonction", "Job title")} placeholder={t("Fonction (facultatif, pour les missions)", "Job title (optional)")} value={profile.job_title} onChange={(e) => setProfile({ ...profile, job_title: e.target.value })} className={field} />
        </>
      )}

      {error && <p role="alert" className="text-sm font-medium text-clay-dark">{error}</p>}

      <button type="submit" disabled={busy} className="h-14 rounded-[18px] bg-lagoon text-base font-semibold text-white disabled:opacity-60">
        {busy ? t("Un instant…", "One moment…") : step === "phone" ? t("Recevoir le code", "Get the code") : step === "code" ? t("Valider", "Confirm") : t("Continuer", "Continue")}
      </button>
      {step === "code" && (
        <button type="button" onClick={() => setStep("phone")} className="text-sm font-semibold text-forest">
          {t("Changer de numéro", "Change number")}
        </button>
      )}
    </form>
  );
}
