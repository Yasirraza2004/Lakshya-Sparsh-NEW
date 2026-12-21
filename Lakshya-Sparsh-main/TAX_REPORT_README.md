# My Tax Report (client dashboard)

## Files

- `frontend/src/ClientDashboard/ClientDashboard.jsx` — mounts MyTaxReportPage for `portal=tax`
- `frontend/src/ClientDashboard/MyTaxReportPage.jsx` — report views, filters, transaction CSV and printing
- `frontend/src/ClientDashboard/MyTaxReportPage.css` — scoped responsive and print styles
- `frontend/src/ClientDashboard/taxReportUtils.js` — pure date, FY, filtering and recorded-flow helpers
- `frontend/tests/taxReportUtils.test.mjs` — deterministic tests. Run `node --test tests/taxReportUtils.test.mjs` from `frontend/`.

## Data source & limitations

Uses the existing authenticated `GET /api/investments/me` portfolio feed, supplied by `ClientDashboard.jsx`. The current feed is a **demo**, NOT an official tax statement. There is **no** new backend tax API, and no claim that the tool computes STCG, LTCG, cost basis, indexation or tax liability. Purchase-only records cannot establish capital gains. Fields without supporting data show **Unavailable** or an em dash.

The report supports April–March Indian financial years, custom date ranges, scheme and transaction direction filters, detail/summary views, print-to-PDF and CSV export of *available activity only*.

## Future FinnSys integration

Use a **backend** connector authorized by the FinnSys provider; do not fetch private reports or expose credentials in React. Obtain investor-scoped acquisition lots, redeemed units, purchase/redemption dates, verified fund classification, any corporate actions, STT and tax treatment. Check these against official statements before enabling capital-gain or tax calculations. Investor access must be restricted server-side to authenticated, authorized records. Keep the current unavailability labels until complete audited data is available.
