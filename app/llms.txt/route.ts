// llms.txt : résumé lisible par les assistants IA des pages publiques d'Appolyn (format llmstxt.org).
export const dynamic = 'force-static';

const BODY = `# Appolyn

> Everything that comes after you build your iOS app, in one place: an AI-optimized App Store listing published in 22+ languages through the App Store Connect API, real downloads and revenue numbers, review replies, competitor tracking and keyword rankings. Built for indie iOS developers.

## Free tools (no signup)

- [App Store metadata checker](https://appolyn.io/tools/app-store-metadata-checker): check title, subtitle, keyword field and promo text against Apple's limits, and clean up wasted keywords.
- [App Store screenshot sizes checker](https://appolyn.io/tools/app-store-screenshot-sizes): accepted iPhone and iPad sizes and a checker for your files.
- [App Store listing audit](https://appolyn.io/tools/app-store-listing-audit): audit any public App Store listing from its link.
- [App Store listing comparison](https://appolyn.io/tools/app-store-listing-compare): compare two public listings side by side.
- [iOS app privacy policy generator](https://appolyn.io/tools/app-store-privacy-policy-generator): tick what your app does with data, get a policy template and the App Privacy categories to declare.
- [App Store submission checklist](https://appolyn.io/tools/app-store-submission-checklist): pre-submission checks tailored to your app, each tied to the Apple guideline behind it.

## Guides

- [Blog](https://appolyn.io/blog): practical guides on App Store rejections, ASO, localization, subscriptions and launch.
- [Docs](https://appolyn.io/docs): setup and SDK documentation.

## Notes

- The free tools only read public App Store data (Apple's iTunes Lookup API). Hidden keyword fields, rankings, downloads and revenue of other apps are not public.
`;

export function GET() {
  return new Response(BODY, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
