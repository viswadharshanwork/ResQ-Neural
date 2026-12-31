# ResQ Neural 1.4.0 release plan

Started from clean release/v1.3.0 at 26bfd43. Local work only, ₹0. Keep the old branch and data. No model downloads, operational connections, pushes or deployments.

1. Freeze evidence before application edits. Six Vitest files passed with 68 tests. TypeScript, production build and ESLint passed. Compare both detailed browser downloads with tests/sf-benchmarks.json and tests/mdu-benchmarks.json (seven scenarios and nine response pairs each). Both matched. [Baseline evidence](screenshots/v1.4.0/before/) includes 1440 × 900 and 390 × 844 captures and [profile](screenshots/v1.4.0/before/profile.json).
2. Isolate reset and city confirmation, protect public mode, validate map loads, investigate terminal progress and render costs. Preserve routing, geography and benchmark fixtures.
3. Add optional operator-led tours for each city. Test cancellation, measured summary, restart, keyboard and motion preferences.
4. Exercise both datasets, offline and hosted-origin behavior, local integrations where available, independent Anna Nagar regression, exports, replay and accessibility. Repeat the exact Chrome profile with the same Vite preview. Compare raw and gzip JS bytes, fetch and worker timings, six seconds at 10×, animation callbacks and sampled heap. Single runs are descriptive.
5. Audit tracked history, licenses and dependencies. Prepare CI, docs, portfolio and local release. Bump only after checks. Isolate hosting headers on cloud-deployment from the verified release and recheck the static artifact. Await approval for publication.

## Dependency baseline

Exact complete graph in package-lock.json at 26bfd43, Node 24.15.0. npm ls --depth=0 reported React and React DOM 19.3.1, Lucide React 0.577.0, Zod 4.6.7, Inter Variable 5.3.2, IBM Plex Mono 5.2.9. Development tools included React types 19.2.17, React DOM types 19.2.3, TypeScript 5.9.3, typescript-eslint 8.79.0, ESLint 9.39.5, Vite 7.3.8, Vitest 4.1.12, Playwright 1.66.1, axe-core/playwright 4.14.1 and Prettier 3.10.3.
