# Namma Devanga Matrimony — frontend

React, Vite, Redux Toolkit, React Router and Tailwind CSS. This frontend targets the Batch 13 Express/PostgreSQL API with the small Batch 14 contact-enquiry patch. See the package-level INTEGRATION_README.md for setup, administrator routes, validation steps and remaining backend-contract limitations.

```bash
npm ci
npm run dev
npm run lint
npm test
npm run build
```

Copy .env.example to .env and set VITE_API_URL to your local backend. Never include server secrets in a Vite environment variable. Optional browser smoke tests: install a Playwright Chromium browser with `npx playwright install chromium`, keep Vite running and execute `npm run test:ui` (set UI_TEST_URL if needed). The browser tests use isolated test responses.
