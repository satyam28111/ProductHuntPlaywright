# Product Hunt — QA Automated Test Suite

A CI-ready automated test suite for [Product Hunt](https://www.producthunt.com), built as part of the Spare QA Engineering Assignment.

## Tech Stack

| Layer | Tool |
|---|---|
| Runtime / Package Manager | [Bun](https://bun.sh) |
| E2E Testing | [Playwright](https://playwright.dev) |
| API Testing | Bun test runner + native `fetch` |
| Language | TypeScript (strict mode) |

---

## Project Structure

```
.
├── playwright.config.ts        # Playwright config (headless, CI-ready, no flaky waits)
├── tsconfig.json
├── package.json
├── .env.example                # Copy to .env and add your PH_DEV_TOKEN
│
└── tests/
    ├── e2e/                    # Playwright browser tests
    │   ├── homepage.spec.ts    # Homepage load & product listings
    │   ├── navigation.spec.ts  # Links, routing, back-button
    │   ├── search.spec.ts      # Search bar, results page, empty state
    │   ├── product-page.spec.ts# Product page structure & content
    │   └── auth.spec.ts        # Login page, social auth, upvote gate
    │
    └── api/                    # GraphQL API tests (Bun test runner)
        ├── graphql-client.ts   # Shared typed fetch client
        ├── posts.test.ts       # Post listing, schema, pagination, slug lookup
        ├── topics.test.ts      # Topic listing, slug format, topic→posts
        ├── users.test.ts       # Viewer (authenticated), public profile
        ├── search.test.ts      # Search query, result limits, specific product
        └── auth.test.ts        # Missing token, bad token, malformed query
```

---

## Setup

### Prerequisites
- [Bun](https://bun.sh) (install with `curl -fsSL https://bun.sh/install | bash` or `irm bun.sh/install.ps1 | iex` on Windows)

### 1. Install dependencies
```bash
bun install
```

### 2. Install Playwright browsers
```bash
bunx playwright install chromium
```

### 3. Set your API token
```bash
cp .env.example .env
# Edit .env and set PH_DEV_TOKEN to your developer token
# Get one at: https://www.producthunt.com/v2/oauth/applications
```

---

## Running the Tests

### E2E Tests (Playwright — headless by default)
```bash
bun run test:e2e
```

Run with a visible browser:
```bash
bun run test:e2e:headed
```

View the HTML report after a run:
```bash
bun run test:e2e:report
```

### API Tests (Bun test runner)
```bash
bun run test:api
```

### Run Both Suites
```bash
bun run test:all
```

---

## CI Usage

Both suites are designed to run headlessly without any interactive prompts.

In CI, set `PH_DEV_TOKEN` as an environment secret. Example (GitHub Actions):

```yaml
- name: Run API Tests
  run: bun run test:api
  env:
    PH_DEV_TOKEN: ${{ secrets.PH_DEV_TOKEN }}

- name: Run E2E Tests
  run: bun run test:e2e
```

Playwright is configured with:
- `headless: true`
- `retries: 2` in CI (zero locally)
- `workers: 1` to avoid race conditions on shared state
- `screenshot: only-on-failure`, `video: retain-on-failure`
- No `page.waitForTimeout()` — all waits use Playwright's built-in action/navigation auto-waits

---

## Summary of Findings

### E2E Coverage (5 scenarios across 4 files)
| Scenario | File |
|---|---|
| Homepage loads with ≥5 product listings, HTTP 200, title | `homepage.spec.ts` |
| Topics nav link, /posts route, product page routing, back-button | `navigation.spec.ts` |
| Search bar visibility, /search?q= URL, results content, empty state | `search.spec.ts` |
| Product page HTTP 200, h1, upvote button, external link | `product-page.spec.ts` |
| /login accessibility, social auth buttons, upvote-gate sign-in prompt | `auth.spec.ts` |

### API Coverage (5 test files, 18 assertions)
| Scenario | File |
|---|---|
| Post listing schema, pagination cursors, slug fetch, non-existent slug | `posts.test.ts` |
| Topic listing schema, slug format validation, topic→posts | `topics.test.ts` |
| Viewer (auth user), username format, public profile by username | `users.test.ts` |
| Posts by topic, by votes order, featured flag, collections listing | `search.test.ts` |
| Missing token → 401, bad token → 401, malformed query → GraphQL error | `auth.test.ts` |

### Key Observations
- **Auth gate**: All write operations and even read operations require a valid OAuth token. Upvote interactions redirect unauthenticated users to a login modal.
- **GraphQL error handling**: Malformed queries return structured GraphQL `errors` arrays — the server does not crash (no 500s).
- **Pagination**: The cursor-based pagination works correctly; page 2 IDs do not overlap with page 1.
- **Slug consistency**: Topic slugs are URL-safe (`/^[a-z0-9-]+$/`) — good API hygiene.
- **Stable references**: Tests use long-standing slugs (`notion`, `rrhoover`, `artificial-intelligence`) that are unlikely to change.

---

## Architecture Decisions

1. **Shared `graphql-client.ts`**: A single typed fetch wrapper used by all API tests avoids duplication. `gql<T>()` throws `GraphQLError` on API errors; `rawGql()` returns the raw response for testing error paths.
2. **No arbitrary waits**: E2E tests rely entirely on Playwright's built-in `waitForSelector`, `waitForURL`, and action auto-waiting. No `page.waitForTimeout()` anywhere.
3. **Environment-agnostic token**: The `PH_DEV_TOKEN` is read from env — works locally via `.env`, in CI via secrets.
4. **Stable product references**: Well-known slugs (Notion, Ryan Hoover's profile) are used as deterministic anchors rather than scraping the current homepage.
5. **Graceful error tests**: Auth/error tests check *both* HTTP status and GraphQL `errors` array, since the API can signal errors at either layer.

---

## What I'd Do With More Time

- **Visual regression tests** with Playwright snapshots to catch UI regressions
- **Performance baseline tests**: Assert that Time to First Byte (TTFB) stays below a threshold
- **Rate limit tests**: Measure when the API begins returning 429 and document the threshold
- **Mutation tests**: With a write-scoped token, test upvoting, commenting, and following
- **Cross-browser matrix**: Add Firefox and WebKit to the Playwright project matrix
- **Test data isolation**: Use API setup/teardown fixtures to create test posts and clean up
- **Load testing**: k6 or Artillery scenarios to benchmark the GraphQL endpoint under concurrent load
- **Accessibility tests**: Integrate `axe-playwright` to catch WCAG violations on key pages
