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
        description="Claim a permanent handle and save your player card. Every account starts at 1200 rating. Email verification and password reset arrive once email delivery is set up."
      />
      <Suspense fallback={<div className="h-[34rem] animate-pulse rounded-3xl bg-ink/5" />}>
        <AuthForm mode="sign-up" />
      </Suspense>
    </div>
  );
}
