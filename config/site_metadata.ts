// Site-wide metadata used by the Next.js `metadata` export in src/app/layout.tsx.
// Drives <title>, <meta description>, Open Graph, and Twitter/X card previews.

// Absolute URL of the deployed app, used as `metadataBase` in src/app/layout.tsx.
// TODO: replace with the production Vercel domain once it exists.
export const SITE_URL = 'http://localhost:3000';

// Short app name. Browser tab suffix and og:site_name in src/app/layout.tsx.
export const SITE_NAME = 'GameCreationSuite';

// Default page title. Used in src/app/layout.tsx.
export const SITE_TITLE = 'GameCreationSuite - Create Games with AI';

// Title template for child pages; `%s` is replaced by the page title. Used in src/app/layout.tsx.
export const SITE_TITLE_TEMPLATE = `%s | ${SITE_NAME}`;

// One-to-two sentence pitch for search results and link previews. Used in src/app/layout.tsx.
export const SITE_DESCRIPTION =
  'Design, generate, preview, and ship video games for web and mobile, with an AI asset pipeline for characters, items, settings, and promotional materials.';

// Keywords for crawlers. Used in src/app/layout.tsx.
export const SITE_KEYWORDS = [
  'game development',
  'game creation',
  'AI',
  'generative AI',
  'game assets',
  'mobile games',
  'web games',
  'game marketing',
];
