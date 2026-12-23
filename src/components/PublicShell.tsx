import Link from "next/link";
import { Logo } from "./Logo";
import { LinkButton } from "./ui";

/** Frame for pages that anyone can open without signing in. */
export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Logo size={30} />
          <nav className="flex items-center gap-4 text-sm" aria-label="Main">
            <Link href="/sat" className="text-muted hover:text-ink">Skills</Link>
            <Link href="/practice" className="text-muted hover:text-ink">Practice</Link>
            <LinkButton href="/signup" size="sm">Sign up free</LinkButton>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">{children}</main>
      <footer className="border-t border-line"><p className="mx-auto max-w-4xl px-4 py-6 text-sm text-muted sm:px-6">ScholarSAT is free and open source. Practice questions are original and not affiliated with the College Board.</p></footer>
    </div>
  );
}
