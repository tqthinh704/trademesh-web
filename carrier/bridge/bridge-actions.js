import { CarrierData } from "../js/carrier-data.js";
import { CarrierBook } from "../js/carrier-book.js";
import { trustedHtml } from "../runtime/trusted-types.js";

class BridgeActions {
  static EVERY_SITE = ["*"];
  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register({
      name: "get_carrier_state",
      description: "Read public PacificLine Freight sailing schedules, ocean freight rates (20GP/40GP/40HC), THC fees, and TEU capacity.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: async () => {
        const book = new CarrierBook();
        let dispatchDesk = "";
        if (typeof DOMParser !== "undefined") {
          try {
            const resp = await fetch(BridgeActions.PAGE);
            if (resp.ok) {
              const doc = new DOMParser().parseFromString(trustedHtml(await resp.text()), "text/html");
              dispatchDesk = doc.querySelector("#carrier-contact")?.textContent?.trim() || "";
            }
          } catch {}
        }
        return book.getState({ dispatchDesk });
      },
    });

    actions.register({
      name: "search_sailings",
      description: "Filter PacificLine Freight public sailing schedules and freight rates by origin and destination UN/LOCODE.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          originCode: { type: "string", description: "Optional origin port code (VNSGN, SGSIN, CNSHA)." },
          destCode: { type: "string", description: "Optional destination port code (NLRTM, USLAX, DEHAM)." },
        },
      },
      execute: (args) => {
        const book = new CarrierBook();
        return {
          ok: true,
          containers: CarrierData.CONTAINERS,
          sailings: book.searchSailings(args.originCode, args.destCode),
        };
      },
    });
  }
}

export { BridgeActions as default };
export const registerActions = BridgeActions.registerActions;
