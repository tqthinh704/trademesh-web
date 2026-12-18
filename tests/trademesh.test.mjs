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

const BASE = "http://localhost:8080";
globalThis.document = StubDocument.fromHtml(await readFile(new URL("../index.html", import.meta.url), "utf8"), `${BASE}/`);
globalThis.Option = StubOption;

const { App } = await import("../js/app.js");
App.page.mount();
const { registerActions } = await import("../site-actions.js");
const { registerActions: registerBridgeActions } = await import("../bridge/bridge-actions.js");
const { AssistantMount } = await import("../site.js");

test("TradeMesh hub multi-agent network and manifest validate cleanly", async () => {
  const config = JSON.parse(await readFile(new URL("../trademesh_desk.network.json", import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const network = new AgentNetwork(config, "trademesh_desk");
  validateNetwork(network);
  assert.equal(network.findFrontMan(), "trademesh_concierge");
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.deepEqual(manifest.allowed_peers, ["https://tqthinh704.github.io"]);
});

test("TradeMesh quotes shipments, builds confirmation dialogs, books and cancels with expectedVersion", async () => {
  const state = App.page.getState();
  const quote = App.page.quoteShipment({
    corridorId: "CORR-VN-NL",
    incoterm: "CIF",
    containerType: "40HC",
    containerCount: 1,
    cargoValueUsd: 40000,
  });
  assert.equal(quote.ok, true);
  assert.equal(quote.totalHubFeeUsd, 340 + 295 + 140 + 115 + 260);

  const leg = App.page.addLeg({
    corridorId: "CORR-VN-NL",
    incoterm: "CIF",
    containerType: "40HC",
    containerCount: 1,
    cargoValueUsd: 40000,
    hsCode: "6109.10",
  });
  assert.equal(leg.ok, true);

  const reviewBook = AssistantMount.reviewDetails(
    {
      tool: "place_shipment_booking",
      args: {
        corridorId: "CORR-VN-NL",
        incoterm: "CIF",
        containerType: "40HC",
        containerCount: 1,
        cargoValueUsd: 40000,
        hsCode: "6109.10",
        shipperCompany: "Saigon Knitwear JSC",
        contactEmail: "exports@saigonknit.vn",
        expectedVersion: state.version,
      },
    },
    AssistantMount.DIALOGS.place_shipment_booking
  );
  assert.ok(reviewBook);
  assert.equal(reviewBook.confirm, "Confirm shipment");

  const booked = App.page.placeBooking({
    corridorId: "CORR-VN-NL",
    incoterm: "CIF",
    containerType: "40HC",
    containerCount: 1,
    cargoValueUsd: 40000,
    hsCode: "6109.10",
    shipperCompany: "Saigon Knitwear JSC",
    contactEmail: "exports@saigonknit.vn",
    expectedVersion: state.version,
  });
  assert.equal(booked.ok, true);
  assert.match(booked.shipment.bookingCode, /^TM-/);

  const reviewCancel = AssistantMount.reviewDetails(
    {
      tool: "cancel_shipment_booking",
      args: {
        bookingCode: booked.shipment.bookingCode,
        shipperCompany: "Saigon Knitwear JSC",
        expectedVersion: booked.version,
      },
    },
    AssistantMount.DIALOGS.cancel_shipment_booking
  );
  assert.ok(reviewCancel);
  assert.equal(reviewCancel.confirm, "Cancel shipment");

  const cancelled = App.page.cancelBooking({
    bookingCode: booked.shipment.bookingCode,
    shipperCompany: "Saigon Knitwear JSC",
    expectedVersion: booked.version,
  });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.status, "cancelled");
});

test("TradeMesh front concierge delegates to compliance_coordinator via ScriptedModel", async () => {
  const bridgeEntries = [];
  registerBridgeActions({ register: (def) => bridgeEntries.push(def) });
  assert.deepEqual(bridgeEntries.map((e) => e.name), ["get_desk_state"]);
  assert.ok(bridgeEntries.every((e) => e.callerOrigins.includes("*")));

  const config = JSON.parse(await readFile(new URL("../trademesh_desk.network.json", import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const network = new AgentNetwork(config, "trademesh_desk");
  const registry = new ActionRegistry();
  const scope = { base: BASE, network: "trademesh_desk" };
  registerActions({ register: registry.register.bind(registry, scope) });

  const model = new ScriptedModel([
    { tool: "compliance_coordinator", arguments: { request: "Explain FOB vs CIF responsibilities on CORR-VN-NL." } },
    { tool: "website_get_desk_state", arguments: {} },
    { text: "CIF adds cargo insurance and coordinator markup on TradeMesh while PacificLine handles ocean freight." },
    { text: "Under CIF on CORR-VN-NL, TradeMesh covers origin drayage, export docs, and cargo insurance; use PacificLine Freight for ocean slot booking." },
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
      frontMan: "trademesh_concierge",
      history: [],
      llm: model,
    },
    "trademesh_concierge",
    { request: "Compare FOB vs CIF responsibilities for VN to Rotterdam." }
  );
  assert.match(reply.text, /PacificLine Freight/);
});
