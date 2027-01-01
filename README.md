# My Care Journals website chat bubble

The website files add an “Ask about the app” bubble in the bottom-right corner.
Visitors open it to ask questions. The panel supports short follow-up conversations,
English and Spanish replies, closing with Escape, and mobile screen widths.
Conversation history stays in page memory and clears on reload.

## Files

- website/index.html is based on the live homepage retrieved November 13, 2026.
  Its only change is the script tag loading mcj-chat.js before the closing body tag.
- website/mcj-chat.js contains the bubble and chat panel.
- cloudflare/worker.mjs handles questions through Workers AI.
- cloudflare/wrangler.jsonc supplies the AI binding and a rate limit.

The public endpoint is pending. The script tag in index.html contains
REPLACE-WITH-YOUR-WORKER until Cloudflare provides a hosted URL.
The public website is served by GitHub Pages, which requires an external
backend for AI requests.

## Publish the backend when ready to make it available

These steps publish a new Cloudflare Worker. Run them when you have decided to
enable hosting for this chatbot.

Open a terminal in this package's cloudflare folder and run

```bash
npx --yes --package=node@22 --package=wrangler@4 -- wrangler deploy
```

Wrangler uses your Cloudflare sign-in. If it asks you to log in, use

```bash
npx --yes --package=node@22 --package=wrangler@4 -- wrangler login
```

A workers.dev account subdomain is required for the public endpoint.
Complete its registration if prompted. This requirement remains for hosting,
even though the earlier Python test used the REST API.

Use the Workers Free account if you want requests to stop at the free daily
AI allowance. Paid accounts can incur usage charges beyond the allowance.
https://developers.cloudflare.com/workers-ai/platform/pricing/

The configuration applies 10 requests per minute per visitor IP within each
Cloudflare location. This is an approximate rate limit, not a hard daily spending
cap. namespace_id 1001 is used for this limiter. If you already have an unrelated
rate limiter with that ID, choose an unused positive integer.
https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/

## Connect the website

Wrangler prints a URL such as
https://my-care-journals-chat.YOUR-SUBDOMAIN.workers.dev.

In website/index.html, replace
https://REPLACE-WITH-YOUR-WORKER.workers.dev/api/chat
with that Worker URL followed by /api/chat.

Upload website/index.html and website/mcj-chat.js to the website root
through your existing publishing workflow. The cloudflare folder is the
backend source and stays out of the website upload.

The Worker uses its AI binding. The website script contains the public endpoint
URL only. Keep the API token used by the Python test in your private terminal workflow.

## Check the published version

Open mycarejournals.com and select “Ask about the app.” Ask whether the
dementia journal is free, then ask what Caregiver Plus adds. Check a Spanish
question, a follow-up, and opening and closing the panel on your phone.

The assistant uses facts from the homepage. Review its answers before relying
on them for customer support. The widget tells visitors that messages go to
Cloudflare and asks them to leave out personal and medical details.

## Verification completed

JavaScript syntax checks passed. Simulated tests passed for opening and closing
the bubble, follow-up history, safe text rendering, retry handling, CORS,
request validation, rate limits, and AI service failures.

The homepage was compared with the live HTML. Removing the new chat script tag
reproduces the original file exactly, including the Cloudflare analytics script.

A browser layout inspection and a live test of this hosted Worker are still pending.
The earlier Python chatbot successfully generated a live answer on your computer.

## Journal page consistency

Every individual journal page uses `/journal-pages.css`. When adding a new
journal, copy an existing journal page, change its content and metadata, and keep
the cover image markup at `width="240" height="240"`. Export square WebP journal
covers at 640 × 640, preserving the established artwork proportions and colors.
Do not add local style overrides for journal cover sizing.

Before publishing, run from the website root:

```bash
python3 tools/check-journal-pages.py
```

The check requires only Python's standard library. It discovers all individual
journal pages, confirms that they use the shared stylesheet and the same HTML
dimensions, and reads each WebP's actual dimensions. The included GitHub Actions
workflow runs this check on pushes and pull requests; it does not deploy the site.

## Optional ChatGPT Ads website measurement

The supplied website pixel and custom `app_store_click` event are implemented
in `ads-conversions.js` and remain disabled by default. No mobile app changes
are needed. Before enabling:

1. In Ads Manager, open Conversions → Data sources → My first pixel, and
   turn off automatic advanced matching. Confirm that the setting is off.
2. Review the website privacy notice. Then change
   `const MEASUREMENT_ENABLED = false;` to `true` in ads-conversions.js.
3. Publish through the usual website workflow. Consent is optional and
   defaults to no measurement; visitors may change their choice at any time.
4. In Ads Manager, test the source at the English home page. On the test
   page, allow measurement and click a store link; verify that
   `app_store_click` appears in the Event Stream. Test events may count in
   reporting. Attach the conversion event to the existing campaign for
   measurement. Custom events cannot optimize campaign delivery.

The integration covers actual clicks on the two My Care Journals store links
on the English and Bangla home pages and the download page. Automatic mobile
store redirects are deliberately not counted; no page-view events are sent.
No pixel is installed on individual condition pages or the mobile apps.
Website measurement does not confirm app installations.
