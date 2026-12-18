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

const BASE = "http://localhost:8081";
globalThis.document = StubDocument.fromHtml(await readFile(new URL("../index.html", import.meta.url), "utf8"), `${BASE}/`);
globalThis.Option = StubOption;

const { App } = await import("../js/app.js");
const { registerActions } = await import("../site-actions.js");
const { registerActions: registerBridgeActions } = await import("../bridge/bridge-actions.js");
const { AssistantMount } = await import("../site.js");

test("PacificLine network and manifest validate cleanly", async () => {
  const config = JSON.parse(await readFile(new URL("../pacificline_carrier.network.json", import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const network = new AgentNetwork(config, "pacificline_carrier");
  validateNetwork(network);
  assert.equal(manifest.networks[0].name, "pacificline_carrier");
  assert.equal(network.findFrontMan(), "pacificline_assistant");
});

test("PacificLine actions register, search sailings, and enforce expectedVersion lock on reserve", async () => {
  const config = JSON.parse(await readFile(new URL("../pacificline_carrier.network.json", import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "pacificline_carrier" };
  registerActions({ register: registry.register.bind(registry, scope) });

  const state = App.page.getState();
  assert.ok(state.sailings.length >= 6);
  const vnsgnRtm = App.page.searchSailings("VNSGN", "NLRTM");
  assert.equal(vnsgnRtm.sailings.length, 1);

  const sel = App.page.selectSailing("PL-VNSGN-NLRTM-01", "40HC", 2);
  assert.equal(sel.ok, true);
  assert.equal(sel.selected.totalUsd, sel.selected.oceanFreightUsd + sel.selected.thcUsd);

  const review = AssistantMount.reviewDetails(
    {
      tool: "reserve_container_slot",
      args: {
        sailingId: "PL-VNSGN-NLRTM-01",
        containerType: "40HC",
        containerCount: 1,
        companyName: "Saigon Knitwear JSC",
        contactEmail: "dispatch@saigonknit.vn",
        expectedVersion: sel.version,
      },
    },
    AssistantMount.DIALOGS.reserve_container_slot
  );
  assert.ok(review);
  assert.equal(review.confirm, "Reserve container slot");

  const stale = App.page.reserveSlot({
    sailingId: "PL-VNSGN-NLRTM-01",
    containerType: "40HC",
    containerCount: 1,
    companyName: "Saigon Knitwear JSC",
    contactEmail: "dispatch@saigonknit.vn",
    expectedVersion: 999,
  });
  assert.equal(stale.ok, false);

  const booked = App.page.reserveSlot({
    sailingId: "PL-VNSGN-NLRTM-01",
    containerType: "40HC",
    containerCount: 1,
    companyName: "Saigon Knitwear JSC",
    contactEmail: "dispatch@saigonknit.vn",
    expectedVersion: sel.version,
  });
  assert.equal(booked.ok, true);
  assert.match(booked.bookingRef, /^PL-/);
  assert.equal(manifest.actions.agentTools.includes("reserve_container_slot"), true);
});

test("PacificLine bridge shares only read-safe actions and front agent runs with ScriptedModel", async () => {
  const bridgeEntries = [];
  registerBridgeActions({ register: (def) => bridgeEntries.push(def) });
  assert.deepEqual(bridgeEntries.map((e) => e.name).sort(), ["get_carrier_state", "search_sailings"]);
  assert.ok(bridgeEntries.every((e) => e.callerOrigins.includes("*")));

  const config = JSON.parse(await readFile(new URL("../pacificline_carrier.network.json", import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const network = new AgentNetwork(config, "pacificline_carrier");
  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "pacificline_carrier" };
  registerActions({ register: registry.register.bind(registry, scope) });

  const model = new ScriptedModel([
    { tool: "website_search_sailings", arguments: { originCode: "VNSGN", destCode: "USLAX" } },
    { text: "Sailing PL-VNSGN-USLAX-03 departs VNSGN for USLAX in 19 days." },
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
      frontMan: "pacificline_assistant",
      history: [],
      llm: model,
    },
    "pacificline_assistant",
    { request: "Find VNSGN to USLAX sailings." }
  );
  assert.match(reply.text, /PL-VNSGN-USLAX-03/);
});
