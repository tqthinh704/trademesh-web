# TradeMesh — Cross-Border Export Federation on the Open Agentic Web

**TradeMesh** is a 3-site federation of **Open Agentic Websites** (MVP Profile 0.3) connecting origin export logistics, ocean freight capacity, and preferential customs clearance directly inside the visitor's browser with zero server-side LLM proxies.

## Federated Websites (Static HTTPS Bundle)

| Site | Path | Network | Role & Capabilities |
| --- | --- | --- | --- |
| **TradeMesh Export Desk** (Hub) | `/` | `trademesh_desk` (`trademesh_concierge`, `booking_specialist`, `compliance_coordinator`) | Quotes FOB/CIF/DDP drayage & cargo insurance, stages export legs, confirms/cancels shipments, and queries partner bridges. |
| **PacificLine Freight** (Partner) | `/carrier/` | `pacificline_carrier` (`pacificline_assistant`) | Exposes VNSGN/SGSIN/CNSHA maritime sailings, open TEU capacity, 20GP/40GP/40HC freight + THC rates, and confirmed slot reservations. |
| **ASEAN Customs Desk** (Partner) | `/customs/` | `asean_customs` (`customs_assistant`) | Calculates MFN vs. EVFTA/RCEP duty savings, lists EUR.1 / REX / Phytosanitary certificate rules, and files pre-check declarations. |

## Architecture & Security Model

- **Browser-Resident Agent Runtime:** Each site bundles the Apache-2.0 Open Agentic Web browser runtime (`runtime/`) with sandboxed worker execution (`sandbox-worker.js`).
- **BYOK Privacy & Origin Isolation:** Visitors configure their own Otari, OpenRouter, Gemini, or OpenAI API key in AI model settings. Keys remain strictly in browser local storage and are never transmitted to partner websites or persisted in this repository.
- **Explicit Consent & Irreversible Action Dialogs:** Cross-site agent delegations trigger explicit user consent cards; irreversible mutations (`place_shipment_booking`, `cancel_shipment_booking`, `reserve_container_slot`, `file_customs_precheck`) use state-version locks (`expectedVersion`) and present human-readable `<dialog>` reviews.
- **Cross-Origin Bridges (`bridge/action-bridge.html`):** Each partner shares only read-safe catalog/calculation actions (`get_carrier_state`, `search_sailings`, `get_customs_state`, `calculate_duty`) with external callers.

## Local Build & Verification

```bash
node --test tests/*.test.mjs carrier/tests/*.test.mjs customs/tests/*.test.mjs
```

Stage 1 Open Agentic Web conformance is verified against the official `conformance/check_site.mjs` runner from `cognizant-ai-labs/agentic-web`. See [docs/conformance_report.txt](docs/conformance_report.txt) after live deployment.

## License

Apache License 2.0 (see `LICENSE`).
