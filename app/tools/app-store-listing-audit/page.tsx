import Link from 'next/link';
import { PublicHeader, PublicFooter } from '@/components/public/shell';
import { ListingAudit } from '@/components/tools/listing-audit';

const PATH = '/tools/app-store-listing-audit';
const TITLE = 'Free App Store Listing Audit: Check Any App by URL';
const DESC = 'Paste an App Store link and get a free audit of the public listing: title, subtitle, screenshots, description, updates, ratings and languages. No signup.';

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: PATH },
  openGraph: { title: TITLE, description: DESC, type: 'website', url: PATH },
};

const FAQ = [
  { q: 'What does the audit check?', a: 'Only what the public App Store exposes: title length, subtitle, number of screenshots, description length, time since the last update, release notes, star rating and rating count, and number of languages.' },
  { q: 'Can it see my hidden keyword field?', a: 'No. The 100-character keyword field and search rankings are only visible in App Store Connect. Use the metadata checker to clean your keyword field, or connect your app to Appolyn to track real rankings.' },
  { q: 'Can I audit a competitor?', a: 'Yes. Any app live on the App Store can be read, which makes it a quick way to compare your listing with the leaders of your category.' },
  { q: 'Why does it say no app was found?', a: 'The app may not be released yet, may not be sold in the country of the link, or the ID may be wrong. Paste the link of the store where the app is available.' },
  { q: 'Is anything stored?', a: 'No. The link is used to read Apple’s public iTunes Lookup API and the result is not saved.' },
];

export default function Page() {
  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'App Store Listing Audit', url: `https://appolyn.io${PATH}`, applicationCategory: 'DeveloperApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Appolyn', url: 'https://appolyn.io' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PublicHeader />
      <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-12">
        <p className="text-sm text-muted-foreground"><Link href="/tools" className="hover:text-foreground">Free tools</Link> / App Store listing audit</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Free App Store listing audit</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Paste an App Store link. Get a prioritized list of what to fix on the public listing, in seconds.</p>
        <div className="mt-8"><ListingAudit /></div>
        <section className="mt-16">
          <h2 className="text-xl font-semibold">Questions</h2>
          <dl className="mt-4 space-y-5">
            {FAQ.map((f) => (
              <div key={f.q}><dt className="font-medium">{f.q}</dt><dd className="mt-1 text-sm text-muted-foreground">{f.a}</dd></div>
            ))}
          </dl>
          <p className="mt-8 text-sm text-muted-foreground">Related: <Link className="underline" href="/tools/app-store-metadata-checker">metadata checker</Link> · <Link className="underline" href="/tools/app-store-screenshot-sizes">screenshot sizes</Link>.</p>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
