import Link from 'next/link';
import { PublicHeader, PublicFooter } from '@/components/public/shell';
import { PrivacyPolicyGenerator } from '@/components/tools/privacy-policy-generator';

const PATH = '/tools/app-store-privacy-policy-generator';
const TITLE = 'Free iOS App Privacy Policy Generator (App Store Ready)';
const DESC = 'Answer a few questions about your app and get a privacy policy template, plus the list of App Privacy categories to declare in App Store Connect. Free, no signup, runs in your browser.';

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: PATH },
  openGraph: { title: TITLE, description: DESC, type: 'website', url: PATH },
};

const FAQ = [
  { q: 'Does my iOS app need a privacy policy?', a: 'App Store Connect requires a Privacy Policy URL for every iOS app, and for macOS apps. The policy must be reachable from the App Store listing and, if your app has an account system or collects data, inside the app too.' },
  { q: 'Where do I put the privacy policy URL?', a: 'In App Store Connect, open your app, then App Information, and fill in the Privacy Policy URL field. You also answer the App Privacy questions on the App Privacy page.' },
  { q: 'What is the difference between the policy and the App Privacy label?', a: 'The policy is a document on your website. The App Privacy label is a questionnaire in App Store Connect that Apple shows on your listing. Both must match what your app and its SDKs really do.' },
  { q: 'Do SDKs count?', a: 'Yes. Apple asks about data collected by your app, including data collected by third-party code you include, such as analytics, ads or crash reporting. Check each SDK’s documentation.' },
  { q: 'Is the generated text legal advice?', a: 'No. It is a plain-language template. Have it reviewed if you handle sensitive data, such as health or location, or if your app targets children.' },
  { q: 'Are my answers stored?', a: 'No. The generator runs entirely in your browser.' },
];

export default function Page() {
  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'iOS App Privacy Policy Generator', url: `https://appolyn.io${PATH}`, applicationCategory: 'DeveloperApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Appolyn', url: 'https://appolyn.io' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PublicHeader />
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-12">
        <p className="text-sm text-muted-foreground"><Link href="/tools" className="hover:text-foreground">Free tools</Link> / Privacy policy generator</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Privacy policy generator for iOS apps</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Tick what your app does with data and get a policy you can publish, plus the App Privacy categories to declare in App Store Connect.</p>
        <div className="mt-8"><PrivacyPolicyGenerator /></div>
        <section className="mt-16 max-w-2xl">
          <h2 className="text-xl font-semibold">Questions</h2>
          <dl className="mt-4 space-y-5">
            {FAQ.map((f) => (
              <div key={f.q}><dt className="font-medium">{f.q}</dt><dd className="mt-1 text-sm text-muted-foreground">{f.a}</dd></div>
            ))}
          </dl>
          <p className="mt-8 text-sm text-muted-foreground">Related: <Link className="underline" href="/tools/app-store-listing-audit">App Store listing audit</Link> · <Link className="underline" href="/tools/app-store-metadata-checker">metadata checker</Link>.</p>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
