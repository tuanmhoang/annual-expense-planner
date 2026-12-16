# Annual Expense Planner

A simple app for planning the year ahead. The planner, About, and support pages are placeholders while the app is being built.

## Development

Use Node.js 22.12 or newer, then run `npm install` and `npm run dev`. Run `npm run build` to check types and build the app, and `npm run preview` to preview the production build locally.

## Cloudflare Workers

The `wrangler.jsonc` configuration serves the Vite build as static assets and falls back to the app for client-side routes. After logging in to Cloudflare with Wrangler, run `npm run build` followed by `npm run deploy` to deploy. Configure a custom domain separately if desired.
