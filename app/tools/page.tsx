import Link from 'next/link';
import { PublicHeader, PublicFooter } from '@/components/public/shell';

const DESC = 'Free tools for indie iOS developers: App Store metadata checker and more. No signup.';
export const metadata = {
  title: 'Free App Store Tools for Indie Developers — Appolyn',
  description: DESC,
  alternates: { canonical: '/tools' },
  openGraph: { title: 'Free tools for indie iOS developers', description: DESC, type: 'website', url: '/tools' },
};

const TOOLS = [
  { href: '/tools/app-store-metadata-checker', name: 'App Store metadata checker', desc: 'Check title, subtitle, keywords and promo text against Apple’s limits, and clean up wasted keywords.' },
  { href: '/tools/app-store-screenshot-sizes', name: 'App Store screenshot sizes checker', desc: 'Every accepted iPhone and iPad size, and a checker for your files: size, format and transparency.' },
  { href: '/tools/app-store-listing-audit', name: 'App Store listing audit', desc: 'Paste any App Store link: title, subtitle, screenshots, description, updates, ratings and languages, with what to fix first.' },
  { href: '/tools/app-store-listing-compare', name: 'App Store listing comparison', desc: 'Your app against a competitor, side by side: title, ratings, screenshots, languages and update freshness.' },
  { href: '/tools/app-store-privacy-policy-generator', name: 'iOS app privacy policy generator', desc: 'Tick what your app does with data: get a policy template and the App Privacy categories to declare in App Store Connect.' },
  { href: '/tools/app-store-submission-checklist', name: 'App Store submission checklist', desc: 'Answer a few questions about your app and get the pre-submission checks that apply, with the Apple guideline behind each.' },
];

export default function ToolsIndex() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <PublicHeader />
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-12">
        <h1 className="text-3xl font-semibold tracking-tight">Free tools for indie iOS developers</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Small, useful, no signup.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {TOOLS.map((t) => (
            <Link key={t.href} href={t.href} className="rounded-xl border border-border p-5 hover:bg-muted/40 transition-colors">
              <h2 className="font-medium">{t.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t.desc}</p>
            </Link>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
