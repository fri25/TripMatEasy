"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogoIcon } from "@/components/icons";
import { ApiError, apiFetch, session } from "@/lib/api";
import type { User } from "@/lib/types";

/** Connexion par numéro de téléphone + code OTP (CDC 4.1.1). */
export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [phone, setPhone] = useState("+229");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code" | "profile">("phone");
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
      setError(e instanceof ApiError ? Object.values(e.errors)[0]?.[0] ?? e.message : "Connexion impossible. Réessayez.");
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
        if (res.profile_complete) router.replace(next);
        else setStep("profile");
      });
    } else {
      run(async () => {
        await apiFetch("/me", { method: "PUT", json: profile });
        router.replace(next);
      });
    }
  };

  const field = "h-[50px] rounded-[14px] border-2 border-sand-deep bg-white px-3.5 text-base font-medium outline-none focus:border-clay";

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4 px-5 pt-10 lg:mx-auto lg:my-12 lg:w-full lg:max-w-md lg:flex-none lg:rounded-3xl lg:bg-white lg:p-10 lg:shadow-float">
      <span className="flex size-12 items-center justify-center rounded-[14px] bg-clay text-white">
        <LogoIcon size={26} />
      </span>
      <h1 className="font-display text-2xl font-semibold">
        {step === "profile" ? "Votre profil" : "Connexion"}
      </h1>
      <p className="text-sm text-muted">
        {step === "phone" && "Saisissez votre numéro : vous recevrez un code par SMS."}
        {step === "code" && `Code envoyé au ${phone}.`}
        {step === "profile" && "Ces informations figurent sur vos reçus de mission."}
      </p>

      {step === "phone" && (
        <input aria-label="Numéro de téléphone" type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className={field} />
      )}
      {step === "code" && (
        <input aria-label="Code reçu" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} className={`${field} tracking-[0.4em]`} />
      )}
      {step === "profile" && (
        <>
          <input aria-label="Nom complet" placeholder="Nom complet" required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className={field} />
          <input aria-label="Fonction" placeholder="Fonction (ex. Inspecteur)" value={profile.job_title} onChange={(e) => setProfile({ ...profile, job_title: e.target.value })} className={field} />
        </>
      )}

      {error && <p role="alert" className="text-sm font-medium text-clay-dark">{error}</p>}

      <button type="submit" disabled={busy} className="h-14 rounded-[18px] bg-lagoon text-base font-semibold text-white disabled:opacity-60">
        {busy ? "Un instant…" : step === "phone" ? "Recevoir le code" : step === "code" ? "Valider" : "Continuer"}
      </button>
      {step === "code" && (
        <button type="button" onClick={() => setStep("phone")} className="text-sm font-semibold text-forest">
          Changer de numéro
        </button>
      )}
    </form>
  );
}
