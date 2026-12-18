import { App } from "./js/app.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_customs_state",
      description: "Read the ASEAN Customs Desk HS code tariff schedules, EVFTA/RCEP/MFN duty rates, clearance fees, required certificates of origin, and filed declarations.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    });

    actions.register({
      name: "calculate_duty",
      description: "Calculate exact import duty, preferential tariff savings vs MFN, inspection/brokerage fees, VAT estimate, and required certificates for an HS code, destination port, trade agreement, and CIF cargo value.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["hsCode", "destPort", "cifUsd"],
        properties: {
          hsCode: { type: "string", enum: App.page.hsCodes(), description: "6-digit HS code from get_customs_state." },
          destPort: { type: "string", enum: App.page.destPorts(), description: "Destination UN/LOCODE port." },
          agreement: { type: "string", enum: App.page.agreements(), description: "Trade agreement: EVFTA, RCEP, or MFN." },
          cifUsd: { type: "number", minimum: 100, maximum: 5000000, description: "Cargo CIF value in USD." },
        },
      },
      execute: (args) => App.page.calculateDuty(args),
    });

    actions.register({
      name: "draft_clearance_dossier",
      description: "Populate the live clearance dossier calculator on the page with an HS code, destination port, agreement, and CIF value.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["hsCode", "destPort", "agreement", "cifUsd"],
        properties: {
          hsCode: { type: "string", enum: App.page.hsCodes(), description: "6-digit HS code." },
          destPort: { type: "string", enum: App.page.destPorts(), description: "Destination UN/LOCODE." },
          agreement: { type: "string", enum: App.page.agreements(), description: "EVFTA, RCEP, or MFN." },
          cifUsd: { type: "number", minimum: 100, maximum: 5000000, description: "Cargo CIF value in USD." },
        },
      },
      execute: (args) => App.page.draftDossier(args),
    });

    actions.register({
      name: "file_customs_precheck",
      description: "File a customs clearance pre-check declaration on this page. Always read website_get_customs_state first for expectedVersion and verify shipper legal name and commercial invoice reference.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["hsCode", "destPort", "agreement", "cifUsd", "shipperName", "invoiceRef", "expectedVersion"],
        properties: {
          hsCode: { type: "string", enum: App.page.hsCodes(), description: "6-digit HS code." },
          destPort: { type: "string", enum: App.page.destPorts(), description: "Destination UN/LOCODE." },
          agreement: { type: "string", enum: App.page.agreements(), description: "EVFTA, RCEP, or MFN." },
          cifUsd: { type: "number", minimum: 100, maximum: 5000000, description: "Cargo CIF value in USD." },
          shipperName: { type: "string", minLength: 2, description: "Exporter / shipper legal company name." },
          invoiceRef: { type: "string", minLength: 3, description: "Commercial invoice reference." },
          expectedVersion: { type: "integer", minimum: 1, description: "Current version from website_get_customs_state." },
        },
      },
      execute: (args) => App.page.filePrecheck(args),
    });
  }
}

export { SiteActions as default };
export const registerActions = SiteActions.registerActions;
