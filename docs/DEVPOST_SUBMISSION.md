# TradeMesh — Open Agentic Web Challenge Submission Copy

- **Project Name:** TradeMesh
- **Tagline / Pitch:** A 3-site Open Agentic Web federation unifying cross-border export coordination, live container sailings, and EVFTA/RCEP customs compliance in browser-resident agents with zero server proxies.
- **Try It Live (Built with / Try it out URL):** `https://tqthinh704.github.io/trademesh-web/`
- **GitHub Repository:** `https://github.com/tqthinh704/trademesh-web`
- **Demo Video (YouTube):** `https://www.youtube.com/watch?v=IW1M6_mrO6I`

## Project Description

### Inspiration
Small and mid-sized Southeast Asian exporters coordinate every ocean container across disconnected portals: origin forwarders for FOB/CIF/DDP drayage and insurance, maritime carriers for TEU space and sailing ETDs, and customs brokers for HS duty rates and EU-Vietnam FTA (`EUR.1` / `REX`) rules. Traditional chatbot integrations trap user prompts and keys on centralized backend servers. With the **Open Agentic Web** (MVP Profile 0.3), each party publishes its own verifiable manifest, agent network, and browser-native action bridge so the user's browser coordinates the workflow directly.

### What It Does
TradeMesh is a federated network of **three live, independent Open Agentic Websites** deployed statically over HTTPS:

1. **TradeMesh Export Desk (Main Hub — `/`):** Runs a 3-agent team (`trademesh_concierge`, `booking_specialist`, `compliance_coordinator`) that quotes FOB/CIF/DDP drayage and cargo insurance, stages export legs on the live page form, confirms and cancels shipment bookings (`TM-401+`) with `expectedVersion` state locking, and delegates ocean freight or tariff queries to partner sites over explicit user-consented cross-origin bridges.
2. **PacificLine Freight (Carrier Node — `/carrier/`):** Exposes live vessel sailings out of VNSGN (Cat Lai), SGSIN (Singapore), and CNSHA (Yangshan) to NLRTM, DEHAM, and USLAX, 20GP/40GP/40HC rates, terminal handling charges, and open TEU allocation. Shares read-only catalog queries (`get_carrier_state`, `search_sailings`) via `bridge/action-bridge.html` while keeping slot reservations (`reserve_container_slot`) local with explicit confirmation.
3. **ASEAN Customs Desk (Compliance Node — `/customs/`):** Exposes HS code schedules (`6109.10`, `6403.99`, `8504.40`, `0901.21`, `8471.30`, `8541.43`), calculates MFN vs. preferential EVFTA and RCEP duties and savings, lists required `EUR.1`/`REX`/Phytosanitary certificates, and records pre-check filings (`file_customs_precheck`) behind versioned human confirmation dialogs.

### Architecture, Safety & BYOK Isolation
- **Zero Server-Side LLM Proxy:** Every site bundles the Apache-2.0 Open Agentic Web browser runtime (`runtime/`) with isolated web-worker execution (`sandbox-worker.js`).
- **BYOK Privacy:** Visitors bring their own Otari, OpenRouter, Gemini, or OpenAI key in AI model settings. Keys reside solely in browser storage and only ever reach the selected LLM router — never partner domains and never this repository.
- **Irreversible Action Confirmation & Consent Cards:** Calling cross-site partners triggers consent prompts showing a 140-character request preview. Irreversible state changes (`place_shipment_booking`, `cancel_shipment_booking`, `reserve_container_slot`, `file_customs_precheck`) compute full details against the live page version and open a native HTML `<dialog>` where the user explicitly approves or declines before execution.

### Verification & Conformance
- **Automated Node Test Suite:** `9 / 9` tests passing (`node --test`) across Hub, Carrier, and Customs covering network/manifest validation, `expectedVersion` locks, `bridge-actions.js` policy boundaries, dialog previews, and `ScriptedModel` multi-agent orchestration.
- **Live Stage 1 Conformance (`cognizant-ai-labs/agentic-web`):** All three deployed HTTPS endpoints (`/`, `/carrier/`, `/customs/`) pass Stage 1 checks (`S1–S2`, `M1–M5`, `N1–N12`, `F1`, `R1`, `P1`, `P3–P6`) — full verified report archived in `docs/conformance_report.txt`.
