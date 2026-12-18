import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { StubDocument } from "./stub_document.mjs";
import { StubOption } from "./stub_option.mjs";
import { ScriptedModel } from "./scripted_model.mjs";

const BASE = "http://localhost:8082";
globalThis.document = StubDocument.fromHtml(await readFile(new URL("../index.html", import.meta.url), "utf8"), `${BASE}/`);
globalThis.Option = StubOption;

const { App } = await import("../js/app.js");
App.page.mount();
const { registerActions } = await import("../site-actions.js");
const { registerActions: registerBridgeActions } = await import("../bridge/bridge-actions.js");
const { AssistantMount } = await import("../site.js");

test("ASEAN Customs network and manifest validate cleanly", async () => {
  const config = JSON.parse(await readFile(new URL("../asean_customs.network.json", import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const network = new AgentNetwork(config, "asean_customs");
  validateNetwork(network);
  assert.equal(manifest.networks[0].name, "asean_customs");
  assert.equal(network.findFrontMan(), "customs_assistant");
});

test("ASEAN Customs calculates EVFTA preferential savings and enforces pre-check version lock", async () => {
  const state = App.page.getState();
  const calc = App.page.calculateDuty({ hsCode: "6109.10", destPort: "NLRTM", agreement: "EVFTA", cifUsd: 40000 });
  assert.equal(calc.ok, true);
  assert.equal(calc.dutyRatePct, 0);
  assert.equal(calc.dutyUsd, 0);
  assert.equal(calc.preferentialSavingsUsd, 4800);

  const review = AssistantMount.reviewDetails(
    {
      tool: "file_customs_precheck",
      args: {
        hsCode: "6109.10",
        destPort: "NLRTM",
        agreement: "EVFTA",
        cifUsd: 40000,
        shipperName: "Saigon Knitwear JSC",
        invoiceRef: "INV-2026-904",
        expectedVersion: state.version,
      },
    },
    AssistantMount.DIALOGS.file_customs_precheck
  );
  assert.ok(review);
  assert.equal(review.confirm, "File customs pre-check");

  const filed = App.page.filePrecheck({
    hsCode: "6109.10",
    destPort: "NLRTM",
    agreement: "EVFTA",
    cifUsd: 40000,
    shipperName: "Saigon Knitwear JSC",
    invoiceRef: "INV-2026-904",
    expectedVersion: state.version,
  });
  assert.equal(filed.ok, true);
  assert.match(filed.filing.filingRef, /^CUST-/);
});

test("ASEAN Customs bridge exposes read-only tariff tools and runs with ScriptedModel", async () => {
  const bridgeEntries = [];
  registerBridgeActions({ register: (def) => bridgeEntries.push(def) });
  assert.deepEqual(bridgeEntries.map((e) => e.name).sort(), ["calculate_duty", "get_customs_state"]);
  assert.ok(bridgeEntries.every((e) => e.callerOrigins.includes("*")));

  const config = JSON.parse(await readFile(new URL("../asean_customs.network.json", import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const network = new AgentNetwork(config, "asean_customs");
  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "asean_customs" };
  registerActions({ register: registry.register.bind(registry, scope) });

  const model = new ScriptedModel([
    { tool: "website_calculate_duty", arguments: { hsCode: "8504.40", destPort: "DEHAM", agreement: "EVFTA", cifUsd: 50000 } },
    { text: "HS 8504.40 qualifies for 0% EVFTA duty to DEHAM with EUR.1 origin certificate." },
  ]);

  const reply = await runAgent(
    {
      network,
      manifest,
      actions: registry,
      baseOrigin: BASE,
      displayOrigin: new URL(BASE).host,
      trace: new TraceBus(),
      isTop: true,
      frontMan: "customs_assistant",
      history: [],
      llm: model,
    },
    "customs_assistant",
    { request: "Check EVFTA duty for HS 8504.40 to Hamburg ($50,000 CIF)." }
  );
  assert.match(reply.text, /0% EVFTA/);
});
