import { ShipmentBook } from "../js/shipment-book.js";
import { PARTNER_SITES, HUB_CONTACT } from "../js/trade-data.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register({
      name: "get_desk_state",
      description: "Read TradeMesh corridors, Incoterms, and export coordination rates.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => ({
        ...new ShipmentBook().getState(),
        partners: PARTNER_SITES,
        contact: HUB_CONTACT,
      }),
    });
  }
}

export { BridgeActions as default };
export const registerActions = BridgeActions.registerActions;
