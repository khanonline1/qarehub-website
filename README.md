# Qarehub website

Company and product website for Qarehub Technologies Private Limited.

## Run locally

Requires Node.js 22 or later. No application dependencies need to be installed.

```powershell
npm run dev
```

Open http://127.0.0.1:3000. To change the listener, copy .env.example to .env and edit HOST and PORT. After changing frontend files, run the build again.

## Project layout

- frontend/build.mjs generates the HTML pages, sitemap and robots.txt.
- frontend/products.mjs defines company and app information shared by the site and API.
- frontend/public contains the styles and image assets.
- backend/server.mjs serves the built website and the JSON API.

## API

| Method | Path | Result |
| --- | --- | --- |
| GET | /api/health | Health status |
| GET | /api/company | Company details |
| GET | /api/apps | Product catalogue |
| GET | /api/apps/:slug | Product details |

## Deployment

Run npm run build and deploy dist/ to a static host. To deploy the Node service, run npm run build followed by npm start and put the Node service behind your HTTPS hosting or reverse proxy. The default host is loopback. Use HOST=0.0.0.0 when the deployment platform requires binding to all interfaces.

The static site needs no API connection. The backend can be hosted independently if an app or future admin dashboard needs it.

Before using the site in app submissions, configure the verified company support email in frontend/products.mjs, add official listing URLs using the optional googlePlay and appStore fields, and replace app privacy placeholders with reviewed, app-specific policies. Use privacyUrl to link an existing policy or update the relevant page in frontend/build.mjs. Connect qarehub.in to the production host and confirm the privacy and support URLs work without sign-in after publication.


## Tag Manager debugging

Headers are generated at build time by frontend/security.mjs; no dashboard variables are used. The `main` branch always gets the strict production CSP and Cross-Origin-Opener-Policy. Any other branch builds as a noindex preview. The branch named `gtm-debug` also adds the Tag Manager Preview-mode origins and omits COOP so Tag Assistant can connect. Push `gtm-debug`, open its preview URL in Tag Assistant, and never merge that branch's output into production. `npm run build:debug` does the same locally.
