import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Card";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-start justify-center gap-6 px-4 py-24 sm:px-6 lg:px-8">
      <Eyebrow>Error 404</Eyebrow>
      <h1 className="font-display text-6xl uppercase leading-[0.9] sm:text-8xl">
        Page <span className="bg-lime px-2 text-on-lime">not found.</span>
      </h1>
      <p className="max-w-lg text-lg text-muted">Check the address or head back home.</p>
      <ButtonLink href="/" size="lg">
        Back home
      </ButtonLink>
    </div>
  );
}
