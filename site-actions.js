import { App } from "./js/app.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_desk_state",
      description: "Read TradeMesh corridors, Incoterms, container handling fees, staged leg, active shipments, partner links (PacificLine Carrier and ASEAN Customs), and unsupported services.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    });

    actions.register({
      name: "quote_shipment",
      description: "Calculate exact TradeMesh origin drayage, port handling, cargo insurance, and coordination fees for a corridor, Incoterm, container count, and cargo value.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["corridorId", "incoterm", "containerType", "containerCount", "cargoValueUsd"],
        properties: {
          corridorId: { type: "string", enum: App.page.corridorIds(), description: "Corridor ID from get_desk_state." },
          incoterm: { type: "string", enum: App.page.incotermCodes(), description: "FOB, CIF, or DDP." },
          containerType: { type: "string", enum: App.page.containerTypes(), description: "20GP, 40GP, or 40HC." },
          containerCount: { type: "integer", minimum: 1, maximum: 20, description: "Number of containers." },
          cargoValueUsd: { type: "number", minimum: 500, maximum: 5000000, description: "Declared commercial invoice value in USD." },
        },
      },
      execute: (args) => App.page.quoteShipment(args),
    });

    actions.register({
      name: "add_shipment_leg",
      description: "Stage a shipment corridor, Incoterm, container selection, cargo value, and HS code in the live TradeMesh shipment calculator.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["corridorId", "incoterm", "containerType", "containerCount", "cargoValueUsd"],
        properties: {
          corridorId: { type: "string", enum: App.page.corridorIds(), description: "Corridor ID." },
          incoterm: { type: "string", enum: App.page.incotermCodes(), description: "FOB, CIF, or DDP." },
          containerType: { type: "string", enum: App.page.containerTypes(), description: "20GP, 40GP, or 40HC." },
          containerCount: { type: "integer", minimum: 1, maximum: 20, description: "Number of containers." },
          cargoValueUsd: { type: "number", minimum: 500, maximum: 5000000, description: "Cargo value in USD." },
          hsCode: { type: "string", description: "Optional 6-digit HS code." },
        },
      },
      execute: (args) => App.page.addLeg(args),
    });

    actions.register({
      name: "place_shipment_booking",
      description: "Confirm and record a new TradeMesh export shipment booking on this page. Always read website_get_desk_state in this turn first for expectedVersion.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["corridorId", "incoterm", "containerType", "containerCount", "cargoValueUsd", "shipperCompany", "contactEmail", "expectedVersion"],
        properties: {
          corridorId: { type: "string", enum: App.page.corridorIds(), description: "Corridor ID." },
          incoterm: { type: "string", enum: App.page.incotermCodes(), description: "FOB, CIF, or DDP." },
          containerType: { type: "string", enum: App.page.containerTypes(), description: "20GP, 40GP, or 40HC." },
          containerCount: { type: "integer", minimum: 1, maximum: 20, description: "Container count." },
          cargoValueUsd: { type: "number", minimum: 500, maximum: 5000000, description: "Cargo value in USD." },
          hsCode: { type: "string", description: "6-digit HS code." },
          shipperCompany: { type: "string", minLength: 2, description: "Shipper legal company name." },
          contactEmail: { type: "string", minLength: 3, description: "Dispatch contact email." },
          expectedVersion: { type: "integer", minimum: 1, description: "Current desk version from website_get_desk_state." },
        },
      },
      execute: (args) => App.page.placeBooking(args),
    });

    actions.register({
      name: "cancel_shipment_booking",
      description: "Cancel an existing confirmed shipment booking and apply the stated administrative fee. Always read website_get_desk_state first for expectedVersion.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["bookingCode", "shipperCompany", "expectedVersion"],
        properties: {
          bookingCode: { type: "string", minLength: 4, description: "Booking code such as TM-401." },
          shipperCompany: { type: "string", minLength: 2, description: "Shipper company name matching the booking." },
          expectedVersion: { type: "integer", minimum: 1, description: "Current desk version from website_get_desk_state." },
        },
      },
      execute: (args) => App.page.cancelBooking(args),
    });
  }
}

export { SiteActions as default };
export const registerActions = SiteActions.registerActions;
