# Static deployment runbook

**Prepared locally.** No repository creation, remote push or deployment has been authorized. The intended GitHub target is `viswadharshanwork/ResQ-Neural`. Keep the release branch and the hosting-only `cloud-deployment` branch separate.

## Candidate and constraints

- [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite), project root at the repository root, Node 24, `npm ci`, `npm run build`, output `dist`. No environment variables, functions, installable backend, API keys, external tiles or cloud AI. Page selection is component state at `/`. There are no client-side deep links to rewrite. A refresh returns to Command Center and preserves the last successful city where storage permits.
- The local production output measured 26 files and 10,273,629 bytes. Its largest asset is 5,955,985 bytes. [Published limits](https://vercel.com/docs/limits) include 100 MB of CLI source and 15,000 source files on Hobby. Exclude screenshots, tools, tests, private files and downloads from the upload. Size eligibility alone cannot establish account eligibility.
- The [Hobby quotas](https://vercel.com/docs/plans/hobby) reviewed for this release include 100 GB fast data transfer, 10 GB fast origin transfer and 1 million CDN requests. The maps dominate initial transfers. Actual use depends on compression, cache behavior and visits. Do not assume unlimited traffic.
- Use Hobby only for an eligible personal, non-commercial demonstration under the current [pricing](https://vercel.com/pricing) and [terms](https://vercel.com/legal/terms). Recheck before publishing. If payment details, an upgrade, a trial or ineligible use are involved, stop and retain local preview. No account or remote build was tested.

## Branch boundaries and headers

The existing release configuration selects Vite and adds no-referrer and nosniff. The hosting branch adds [response headers](https://vercel.com/docs/project-configuration/vercel-json) and upload exclusions. It restricts connections, workers and scripts to the same origin, denies framing, object embedding, microphone, camera and geolocation, and permits inline styles for existing dynamic layout. See [CSP reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy). Never add a proxy for the model or speech helpers. Omit analytics and injected third-party scripts. Cache hashed assets immutably and revalidate mutable city JSON and the shell. Retain the full public directory in the build, including the licenses, map layers, local fonts and icon.

## Local rehearsal

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
node scripts/public-demo.mjs
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

The public script needs local Chrome. It intercepts an HTTPS test origin in Playwright, serves actual build files with the branch's common headers, records requests, and fails on unexpected origins, browser errors, benchmark differences or tagged accessibility violations. It exercises reload, both cities, offline playback, multilingual reports and exports. Its default output is under `.research/demo`. This is a static-host simulation. The Vite loopback preview intentionally permits optional local services. Neither test certifies a remote platform's header matching, caching, billing or traffic.

## Publication gates

1. Review [the checklist](RELEASE_CHECKLIST.md), author email visibility in existing history, rights to publish the original code, all screenshots and third-party attribution. Confirm any intended project-wide code license separately. Never rewrite existing history without authorization.
2. **After explicit GitHub approval**, create an empty repository under the intended account with the approved visibility. Leave automatic initialization off. Verify `git remote -v`, then add the approved URL as origin. Push `release/v1.4.0` as the initial default branch or map that exact tip to remote `main`. Push `cloud-deployment` separately if authorized. Verify Actions, relative links and source data access. A tag or GitHub Release can follow separate approval.
3. **After explicit deployment approval**, import the approved repository into a personal Hobby project, choose `cloud-deployment` as production branch and verify the settings above. Import can trigger an immediate deployment. Avoid connecting the project beforehand. Use the original approved release commit to verify the hosting-only diff.
4. On the authorized URL inspect the root, JS worker, fonts, JSON response types and cache headers. Verify CSP, no external requests, attribution, both benchmark downloads, tour replay and hard refresh. Inspect usage after the first visits and disable further deployments if the free allowance is at risk. For rollback, restore a previously verified deployment or take the demo offline if none exists.

## Local hosting branch rehearsal

On the static build from `d555da3`, Chrome completed the [public-origin rehearsal](screenshots/v1.4.0/demo/hosting.json) with this branch’s common headers applied. Both sets of seven scenarios matched the saved results. The guided mission and independent Tamil report matched the release measurements. Five tagged axe scans passed and the test recorded no browser errors or off-origin requests. Inspected the cache patterns against the root, four geographic files and hashed asset names. Actual edge caching and remote CI require an approved deployment and publication.

A separate local stress check cancelled a Settings change with Escape, then switched six times between cities. Chrome exposed one active worker after each switch. After forced garbage collection, window heap ranged from 14.2 to 14.5 MiB for Madurai and 18.5 to 18.8 MiB for San Francisco. These short observations exclude worker and GPU memory.
