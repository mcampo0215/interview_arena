import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { AuthForm } from "@/features/auth/AuthForm";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:px-8">
      <PageHeader
        eyebrow="Account"
        title="Join the arena"
        description="Choose your handle and start practicing. New players begin at 0 rating in Bronze 1."
      />
      <Suspense fallback={<div className="h-[34rem] animate-pulse rounded-3xl bg-ink/5" />}>
        <AuthForm mode="sign-up" />
      </Suspense>
    </div>
  );
}
