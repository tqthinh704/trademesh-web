import { TRADE_CORRIDORS, INCOTERMS, CARGO_PACKAGES, INITIAL_SHIPMENTS } from "./trade-data.js";

export class ShipmentBook {
  constructor() {
    this.version = 1;
    this.corridors = TRADE_CORRIDORS.map((c) => ({ ...c }));
    this.incoterms = INCOTERMS.map((i) => ({ ...i }));
    this.packages = CARGO_PACKAGES.map((p) => ({ ...p }));
    this.shipments = INITIAL_SHIPMENTS.map((s) => ({ ...s }));
    this.nextSeq = 408;
    this.stagedLeg = {
      corridorId: "CORR-VN-NL",
      incoterm: "CIF",
      containerType: "40HC",
      containerCount: 1,
      cargoValueUsd: 35000,
      hsCode: "6109.10",
    };
  }

  findCorridor(corridorId) {
    const clean = String(corridorId || "").trim().toUpperCase();
    return this.corridors.find((c) => c.corridorId === clean) || null;
  }

  findIncoterm(code) {
    const clean = String(code || "").trim().toUpperCase();
    return this.incoterms.find((i) => i.code === clean) || null;
  }

  findPackage(containerType) {
    const clean = String(containerType || "").trim().toUpperCase();
    return this.packages.find((p) => p.code === clean) || null;
  }

  quoteShipment({ corridorId, incoterm, containerType, containerCount, cargoValueUsd }) {
    const corridor = this.findCorridor(corridorId);
    if (!corridor) {
      return { ok: false, reason: `Unknown trade corridor '${corridorId}'.`, field: "corridorId" };
    }
    const term = this.findIncoterm(incoterm || "CIF");
    if (!term) {
      return { ok: false, reason: `Unsupported Incoterm '${incoterm}'. Use FOB, CIF, or DDP.`, field: "incoterm" };
    }
    const pkg = this.findPackage(containerType || "40HC");
    if (!pkg) {
      return { ok: false, reason: `Unsupported container type '${containerType}'. Use 20GP, 40GP, or 40HC.`, field: "containerType" };
    }
    const count = Number(containerCount);
    if (!Number.isInteger(count) || count < 1 || count > 20) {
      return { ok: false, reason: "Container count must be an integer between 1 and 20.", field: "containerCount" };
    }
    const cargoVal = Number(cargoValueUsd);
    if (!Number.isFinite(cargoVal) || cargoVal < 500 || cargoVal > 5000000) {
      return { ok: false, reason: "Declared cargo value must be between $500 and $5,000,000 USD.", field: "cargoValueUsd" };
    }

    const drayageUsd = corridor.baseDrayageUsd * count;
    const portHandlingUsd = pkg.handlingUsd * count;
    const insuranceUsd = term.includesMainFreight ? Math.round((cargoVal * corridor.insuranceRateBps) / 10000) : 0;
    const coordinatorFeeUsd = corridor.exportDocFeeUsd + term.markupUsd;
    const totalHubFeeUsd = drayageUsd + portHandlingUsd + insuranceUsd + coordinatorFeeUsd;
    const cancellationFeeUsd = Math.max(45, Math.round(totalHubFeeUsd * 0.05));

    return {
      ok: true,
      corridorId: corridor.corridorId,
      corridorLabel: corridor.label,
      originPort: corridor.originPort,
      destPort: corridor.destPort,
      carrierSailingHint: corridor.carrierSailingHint,
      defaultTransitDays: corridor.defaultTransitDays,
      incoterm: term.code,
      incotermName: term.name,
      containerType: pkg.code,
      containerCount: count,
      cargoValueUsd: cargoVal,
      drayageUsd,
      portHandlingUsd,
      insuranceUsd,
      coordinatorFeeUsd,
      totalHubFeeUsd,
      cancellationFeeUsd,
      note: "Hub fee covers origin drayage, export docs, cargo insurance (CIF/DDP), and coordination. Ocean freight and customs duty come from partner desks.",
    };
  }

  addLeg({ corridorId, incoterm, containerType, containerCount, cargoValueUsd, hsCode }) {
    const quote = this.quoteShipment({ corridorId, incoterm, containerType, containerCount, cargoValueUsd });
    if (!quote.ok) {
      return quote;
    }
    this.stagedLeg = {
      corridorId: quote.corridorId,
      incoterm: quote.incoterm,
      containerType: quote.containerType,
      containerCount: quote.containerCount,
      cargoValueUsd: quote.cargoValueUsd,
      hsCode: String(hsCode || this.stagedLeg.hsCode || "6109.10").trim(),
    };
    return { ok: true, stagedLeg: { ...this.stagedLeg }, quote };
  }

  checkPlaceBooking(args) {
    const shipperCompany = String(args?.shipperCompany || "").trim();
    const contactEmail = String(args?.contactEmail || "").trim();
    const expectedVersion = Number(args?.expectedVersion);

    if (shipperCompany.length < 2) {
      return { ok: false, reason: "Shipper company name is required.", field: "shipperCompany" };
    }
    if (!contactEmail.includes("@")) {
      return { ok: false, reason: "Valid dispatch email address is required.", field: "contactEmail" };
    }
    if (Number.isInteger(expectedVersion) && expectedVersion !== this.version) {
      return {
        ok: false,
        reason: `Desk state updated (expected v${expectedVersion}, current v${this.version}). Read website_get_desk_state and retry.`,
        field: "expectedVersion",
      };
    }

    return this.quoteShipment({
      corridorId: args.corridorId,
      incoterm: args.incoterm,
      containerType: args.containerType,
      containerCount: args.containerCount,
      cargoValueUsd: args.cargoValueUsd,
    });
  }

  placeBooking(args) {
    const checked = this.checkPlaceBooking(args);
    if (!checked.ok) {
      return checked;
    }
    const bookingCode = `TM-${this.nextSeq++}`;
    this.version += 1;
    this.stagedLeg = {
      corridorId: checked.corridorId,
      incoterm: checked.incoterm,
      containerType: checked.containerType,
      containerCount: checked.containerCount,
      cargoValueUsd: checked.cargoValueUsd,
      hsCode: String(args.hsCode || "6109.10").trim(),
    };

    const record = {
      bookingCode,
      corridorId: checked.corridorId,
      corridorLabel: checked.corridorLabel,
      incoterm: checked.incoterm,
      containerType: checked.containerType,
      containerCount: checked.containerCount,
      cargoValueUsd: checked.cargoValueUsd,
      hsCode: this.stagedLeg.hsCode,
      shipperCompany: String(args.shipperCompany).trim(),
      contactEmail: String(args.contactEmail).trim(),
      totalHubFeeUsd: checked.totalHubFeeUsd,
      cancellationFeeUsd: checked.cancellationFeeUsd,
      status: "confirmed",
    };
    this.shipments.unshift(record);
    return { ok: true, version: this.version, shipment: record };
  }

  checkCancelBooking({ bookingCode, shipperCompany, expectedVersion }) {
    const code = String(bookingCode || "").trim().toUpperCase();
    const company = String(shipperCompany || "").trim().toLowerCase();
    const found = this.shipments.find((s) => s.bookingCode.toUpperCase() === code);
    if (!found) {
      return { ok: false, reason: `No shipment found with booking code '${bookingCode}'.`, field: "bookingCode" };
    }
    if (found.status === "cancelled") {
      return { ok: false, reason: `Shipment ${found.bookingCode} is already cancelled.`, field: "bookingCode" };
    }
    if (company && !found.shipperCompany.toLowerCase().includes(company) && !company.includes(found.shipperCompany.toLowerCase())) {
      return { ok: false, reason: "Shipper company name does not match this shipment record.", field: "shipperCompany" };
    }
    const ver = Number(expectedVersion);
    if (Number.isInteger(ver) && ver !== this.version) {
      return { ok: false, reason: `Desk state updated (expected v${ver}, current v${this.version}). Read website_get_desk_state first.`, field: "expectedVersion" };
    }
    return { ok: true, shipment: { ...found } };
  }

  cancelBooking(args) {
    const checked = this.checkCancelBooking(args || {});
    if (!checked.ok) {
      return checked;
    }
    const target = this.shipments.find((s) => s.bookingCode === checked.shipment.bookingCode);
    target.status = "cancelled";
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      bookingCode: target.bookingCode,
      cancellationFeeUsd: target.cancellationFeeUsd,
      status: target.status,
    };
  }

  getState() {
    return {
      version: this.version,
      corridors: this.corridors.map((c) => ({ ...c })),
      incoterms: this.incoterms.map((i) => ({ ...i })),
      packages: this.packages.map((p) => ({ ...p })),
      stagedLeg: { ...this.stagedLeg },
      shipmentsCount: this.shipments.length,
      shipments: this.shipments.map((s) => ({ ...s })),
    };
  }
}
