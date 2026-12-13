// Site settings. Change these without touching code.
export default {
  title: { sk: 'Rodinná kuchárka', en: 'Family Cookbook' },
  tagline: {
    sk: 'Recepty z rodinných zošitov, po slovensky aj po anglicky.',
    en: 'Recipes from the family notebooks, in Slovak and English.',
  },
  // First language is the default.
  languages: ['sk', 'en'],
  // Which folder in themes/ styles the site: 'notebook' or 'newsprint'.
  theme: process.env.COOKBOOK_THEME ?? 'notebook',
  // Show photos of the original handwritten/scanned pages on recipe pages.
  showSourcePages: true,
  // Who a recipe came from ("od Anna Nováková" in a notebook). The site is public, so
  // 'initials' (default) shows "Anna N."; 'full' shows the credit as written in recipe.yaml;
  // false hides it. The recipe files themselves keep only initials of surnames.
  credits: 'initials',
  // false: ask search engines not to list the site or its pictures (a robots "noindex" tag on every
  // page, plus the X-Robots-Tag header in vercel.json for the images). The site stays open to
  // anyone with the link. To let search engines in, set true AND delete the header in vercel.json;
  // the build check refuses the two out of step.
  searchEngines: false,
  // Extras. Set any to false to remove it from the site; nothing else changes.
  features: {
    search: true,        // search page + header link
    scaler: true,        // ½× 1× 2× 3× buttons on ingredients
    cookMode: true,      // keep screen awake, tap steps as done
    print: true,         // print button + print stylesheet
    randomRecipe: true,  // "What shall we cook?" button on the home page
    reviewPage: true,    // /<lang>/review/ — recipes still to check against the original
  },
  // Public URL of the deployed site, e.g. https://example.github.io. Optional: when set,
  // pages get a canonical link and absolute language alternates.
  site: process.env.SITE_URL ?? undefined,
  // Sub-path when hosted in a folder, e.g. '/cookbook' for GitHub Pages
  // project sites. Leave '/' for a domain or Netlify/Cloudflare.
  base: process.env.BASE_PATH ?? '/',
};
