import { App } from "./js/app.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_carrier_state",
      description: "Read the live PacificLine Freight sailings schedule, TEU availability, freight rates, current selected sailing, version counter, and reservations on this page.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    });

    actions.register({
      name: "search_sailings",
      description: "Filter PacificLine Freight sailings by optional origin port code (VNSGN, SGSIN, CNSHA) and destination port code (NLRTM, USLAX, DEHAM). Read-only.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          originCode: { type: "string", description: "Optional origin UN/LOCODE such as VNSGN, SGSIN, CNSHA." },
          destCode: { type: "string", description: "Optional destination UN/LOCODE such as NLRTM, USLAX, DEHAM." },
        },
      },
      execute: (args) => App.page.searchSailings(args.originCode, args.destCode),
    });

    actions.register({
      name: "select_sailing",
      description: "Select a sailing and container specification in the visible reservation calculator on the page without placing a booking.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sailingId", "containerType", "containerCount"],
        properties: {
          sailingId: { type: "string", enum: App.page.sailingIds(), description: "Sailing id from website_get_carrier_state." },
          containerType: { type: "string", enum: App.page.containerIds(), description: "Container size code." },
          containerCount: { type: "integer", minimum: 1, maximum: 20, description: "Number of containers." },
        },
      },
      execute: (args) => App.page.selectSailing(args.sailingId, args.containerType, args.containerCount),
    });

    actions.register({
      name: "reserve_container_slot",
      description: "Place a confirmed container slot reservation. Always read website_get_carrier_state in this turn first for expectedVersion and verify shipper company name and contact email. The browser asks the visitor to confirm before submitting.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sailingId", "containerType", "containerCount", "companyName", "contactEmail", "expectedVersion"],
        properties: {
          sailingId: { type: "string", enum: App.page.sailingIds(), description: "Sailing id." },
          containerType: { type: "string", enum: App.page.containerIds(), description: "Container size code." },
          containerCount: { type: "integer", minimum: 1, maximum: 20, description: "Number of containers." },
          companyName: { type: "string", minLength: 1, description: "Shipper company name." },
          contactEmail: { type: "string", minLength: 3, description: "Contact email address." },
          expectedVersion: { type: "integer", minimum: 1, description: "Current version from website_get_carrier_state." },
        },
      },
      execute: (args) => App.page.reserveSlot(args),
    });
  }
}

export { SiteActions as default };
export const registerActions = SiteActions.registerActions;
