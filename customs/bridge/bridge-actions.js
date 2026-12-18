import { CustomsBook } from "../js/customs-book.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register({
      name: "get_customs_state",
      description: "Read ASEAN Customs Desk HS schedules, preferential duty rates (EVFTA, RCEP, MFN), clearance fees, and origin certificate requirements.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => new CustomsBook().getState(),
    });

    actions.register({
      name: "calculate_duty",
      description: "Calculate import duty, preferential savings vs MFN, inspection/brokerage fees, and required certificates for an HS code, destination port, agreement, and CIF USD value.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["hsCode", "destPort", "cifUsd"],
        properties: {
          hsCode: { type: "string", description: "6-digit HS code such as 6109.10 or 8504.40." },
          destPort: { type: "string", description: "Destination port code such as NLRTM, DEHAM, USLAX." },
          agreement: { type: "string", description: "Trade agreement: EVFTA, RCEP, or MFN." },
          cifUsd: { type: "number", minimum: 100, maximum: 5000000, description: "Cargo CIF value in USD." },
        },
      },
      execute: (args) => new CustomsBook().calculateDuty(args || {}),
    });
  }
}

export { BridgeActions as default };
export const registerActions = BridgeActions.registerActions;
