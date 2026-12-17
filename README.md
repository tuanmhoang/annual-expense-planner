# Annual Expense Planner

A simple app for planning annual expenses and optional income without an account. The About and support pages are placeholders.

Plans are saved in the current browser and are not synced between devices. Clearing browser data can delete them. Use Manage plan to download a JSON backup and restore it later or on another device. PDF reports and CSV exports are useful for sharing but are not complete backups.

## Optional support and repository links

The GitHub footer link points to this repository. While the repository is private, only people with access can open it. Set `repositoryUrl` to `null` in `src/config.ts` to hide the link. To enable bank transfer support, provide a real QR image and its matching bank, account holder, and account number in `bankTransfer`. These values are public in the built app. Verify the receiving details against the bank-provided QR and test a scan on a real phone before publishing them. Leave the option unset when any detail is unavailable.

## Development

Use Node.js 22.12 or newer, then run `npm install` and `npm run dev`. Run `npm run build` to check types and build the app, `npm test` to run unit tests, and `npm run preview` to preview the production build locally.

## Cloudflare Workers

The `wrangler.jsonc` configuration serves the Vite build as static assets and falls back to the app for client-side routes. After logging in to Cloudflare with Wrangler, run `npm run build` followed by `npm run deploy` to deploy. Configure a custom domain separately if desired.
