import Link from 'next/link';
import { PublicHeader, PublicFooter } from '@/components/public/shell';
import { ListingCompare } from '@/components/tools/listing-compare';

const PATH = '/tools/app-store-listing-compare';
const TITLE = 'Compare Two App Store Listings Side by Side (Free)';
const DESC = 'Paste your App Store link and a competitor’s: compare title, subtitle, ratings, screenshots, languages and update freshness side by side. Free, no signup.';

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: PATH },
  openGraph: { title: TITLE, description: DESC, type: 'website', url: PATH },
};

const FAQ = [
  { q: 'What is compared?', a: 'Only public App Store data: title and subtitle length, rating and rating count, number of iPhone screenshots, languages listed, last update date, release date and price.' },
  { q: 'Does it show my competitor’s keywords or revenue?', a: 'No. The keyword field, search rankings, downloads and revenue are not public. Anything claiming exact competitor revenue from the store page alone is estimating.' },
  { q: 'Can I compare apps from different countries?', a: 'Yes. Each link is read in the store of its own country (for example /fr/ or /us/). Ratings are per country, so compare apps from the same store when you can.' },
  { q: 'Is anything stored?', a: 'No. Both links are used to read Apple’s public iTunes Lookup API and nothing is saved.' },
];

export default function Page() {
  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'App Store Listing Comparison', url: `https://appolyn.io${PATH}`, applicationCategory: 'DeveloperApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Appolyn', url: 'https://appolyn.io' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PublicHeader />
      <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-12">
        <p className="text-sm text-muted-foreground"><Link href="/tools" className="hover:text-foreground">Free tools</Link> / Listing comparison</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Compare two App Store listings</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Your app against a competitor, side by side, on everything the public listing exposes.</p>
        <div className="mt-8"><ListingCompare /></div>
        <section className="mt-16">
          <h2 className="text-xl font-semibold">Questions</h2>
          <dl className="mt-4 space-y-5">
            {FAQ.map((f) => (
              <div key={f.q}><dt className="font-medium">{f.q}</dt><dd className="mt-1 text-sm text-muted-foreground">{f.a}</dd></div>
            ))}
          </dl>
          <p className="mt-8 text-sm text-muted-foreground">Related: <Link className="underline" href="/tools/app-store-listing-audit">listing audit</Link> · <Link className="underline" href="/tools/app-store-metadata-checker">metadata checker</Link>.</p>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
