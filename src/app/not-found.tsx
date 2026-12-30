import Link from "next/link";
import { Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col items-center justify-center px-6 text-center">
      <Logo size={72} />
      <h1 className="mt-6 text-3xl font-extrabold">This step doesn&apos;t exist yet</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        The page you are looking for could not be found. Head back and keep climbing.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-2xl bg-gradient-to-br from-teal to-teal-dark px-6 py-3.5 font-extrabold text-[#03211c] active:scale-95"
      >
        Back to Kovimera
      </Link>
    </main>
  );
}
