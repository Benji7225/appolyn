import Link from 'next/link';
import { PublicHeader, PublicFooter } from '@/components/public/shell';
import { ReviewChecklist } from '@/components/tools/review-checklist';

const PATH = '/tools/app-store-submission-checklist';
const TITLE = 'App Store Submission Checklist: Avoid Common Rejections (Free)';
const DESC = 'A free pre-submission checklist for iOS apps, tailored to your app: accounts, subscriptions, tracking, permissions and more, with the Apple guideline behind each item. No signup.';

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: PATH },
  openGraph: { title: TITLE, description: DESC, type: 'website', url: PATH },
};

const FAQ = [
  { q: 'Is this the official Apple checklist?', a: 'No. It is a practical list built from Apple’s App Store Review Guidelines and the common causes of rejection. Apple’s guidelines change, so check the linked source for anything you are unsure about.' },
  { q: 'Why does the list change when I tick a question?', a: 'Some rules only apply to some apps. Account deletion matters only if users can create an account, restore purchases only if you sell something, and so on.' },
  { q: 'Does ticking everything guarantee approval?', a: 'No. Review is done by people and can ask for changes. The list covers the frequent, avoidable causes.' },
  { q: 'Are my answers saved?', a: 'Only in your browser, so you can come back later. Nothing is sent to a server.' },
  { q: 'What if my app is rejected anyway?', a: 'Read the rejection message in App Store Connect, fix the cited guideline and reply in the Resolution Center. Our blog has guides on the most common rejections.' },
];

export default function Page() {
  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'App Store Submission Checklist', url: `https://appolyn.io${PATH}`, applicationCategory: 'DeveloperApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: 'Appolyn', url: 'https://appolyn.io' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PublicHeader />
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-12">
        <p className="text-sm text-muted-foreground"><Link href="/tools" className="hover:text-foreground">Free tools</Link> / Submission checklist</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">App Store submission checklist</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Tell us what your app has and get only the checks that apply, each with the guideline behind it. Tick as you go, copy it into your notes.</p>
        <div className="mt-8"><ReviewChecklist /></div>
        <section className="mt-16 max-w-2xl">
          <h2 className="text-xl font-semibold">Questions</h2>
          <dl className="mt-4 space-y-5">
            {FAQ.map((f) => (
              <div key={f.q}><dt className="font-medium">{f.q}</dt><dd className="mt-1 text-sm text-muted-foreground">{f.a}</dd></div>
            ))}
          </dl>
          <p className="mt-8 text-sm text-muted-foreground">Source: <a className="underline" href="https://developer.apple.com/app-store/review/guidelines/" rel="noopener noreferrer" target="_blank">App Store Review Guidelines</a>. Related: <Link className="underline" href="/tools/app-store-screenshot-sizes">screenshot sizes</Link> · <Link className="underline" href="/tools/app-store-privacy-policy-generator">privacy policy generator</Link> · <Link className="underline" href="/tools/app-store-listing-audit">listing audit</Link>.</p>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
