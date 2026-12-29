import type { Metadata } from "next";
import { Suspense } from "react";
import { Screen } from "@/components/motion/Screen";
import { LoginForm } from "./LoginForm";
import { PRIVATE_PAGE } from "@/lib/seo";

export const metadata: Metadata = { title: "Connexion", robots: PRIVATE_PAGE };

export default function LoginPage({ searchParams }: PageProps<"/connexion">) {
  return (
    <Screen>
      <Suspense fallback={<div className="bg-weave h-[34vh] min-h-[230px]" />}>
        <Login searchParams={searchParams} />
      </Suspense>
    </Screen>
  );
}

async function Login({ searchParams }: Pick<PageProps<"/connexion">, "searchParams">) {
  const { next } = await searchParams;
  // Seuls les chemins internes sont acceptés comme retour après connexion
  const target = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  return <LoginForm next={target} />;
}
