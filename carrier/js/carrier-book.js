import { CarrierData } from "./carrier-data.js";

export class CarrierBook {
  constructor() {
    this.sailings = CarrierData.SAILINGS.map(s => ({ ...s }));
    this.selected = null;
    this.reservations = [];
    this.version = 1;
    this.nextSeq = 104;
    this.onChange = null;
  }

  notify() {
    if (typeof this.onChange === "function") {
      this.onChange();
    }
  }

  findSailing(id) {
    return this.sailings.find(s => s.id === id) || null;
  }

  findContainer(containerType) {
    return CarrierData.CONTAINERS.find(c => c.id === containerType) || null;
  }

  rateForContainer(sailing, containerType) {
    if (containerType === "20GP") return sailing.rate20gpUsd;
    if (containerType === "40GP") return sailing.rate40gpUsd;
    return sailing.rate40hcUsd;
  }

  searchSailings(originCode = "", destCode = "") {
    const o = String(originCode || "").trim().toUpperCase();
    const d = String(destCode || "").trim().toUpperCase();
    return this.sailings.filter(s =>
      (!o || s.originCode === o) && (!d || s.destCode === d));
  }

  quoteSailing(sailingId, containerType = "40HC", containerCount = 1) {
    const sailing = this.findSailing(sailingId);
    if (!sailing) {
      return { ok: false, reason: `Unknown sailing id "${sailingId}".`, field: "sailingId" };
    }
    const container = this.findContainer(containerType);
    if (!container) {
      return { ok: false, reason: `Unsupported container type "${containerType}".`, field: "containerType" };
    }
    const count = Number(containerCount);
    if (!Number.isInteger(count) || count < 1 || count > 20) {
      return { ok: false, reason: "Container count must be a whole number from 1 to 20.", field: "containerCount" };
    }
    const teuNeeded = count * container.teu;
    if (teuNeeded > sailing.availableTeu) {
      return {
        ok: false,
        reason: `Requested ${teuNeeded} TEU exceeds ${sailing.availableTeu} TEU available on ${sailing.vessel}.`,
        field: "containerCount",
      };
    }
    const oceanFreightUsd = this.rateForContainer(sailing, containerType) * count;
    const thcUsd = sailing.thcUsd * count;
    const totalUsd = oceanFreightUsd + thcUsd;
    return {
      ok: true,
      sailingId: sailing.id,
      vessel: sailing.vessel,
      voyage: sailing.voyage,
      route: `${sailing.originCode} -> ${sailing.destCode}`,
      etd: sailing.etd,
      eta: sailing.eta,
      transitDays: sailing.transitDays,
      containerType,
      containerCount: count,
      teuNeeded,
      oceanFreightUsd,
      thcUsd,
      totalUsd,
    };
  }

  selectSailing(sailingId, containerType = "40HC", containerCount = 1) {
    const quote = this.quoteSailing(sailingId, containerType, containerCount);
    if (!quote.ok) {
      return quote;
    }
    this.selected = quote;
    this.version += 1;
    this.notify();
    return { ok: true, selected: this.selected, version: this.version };
  }

  checkReservation({ sailingId, containerType, containerCount, companyName, contactEmail, expectedVersion }) {
    if (expectedVersion !== undefined && Number(expectedVersion) !== this.version) {
      return {
        ok: false,
        reason: `Page state changed (version ${this.version} vs expected ${expectedVersion}). Read carrier state again before reserving.`,
        field: "expectedVersion",
      };
    }
    if (!String(companyName || "").trim()) {
      return { ok: false, reason: "Shipper company name is required.", field: "companyName" };
    }
    const email = String(contactEmail || "").trim();
    if (!email || !email.includes("@")) {
      return { ok: false, reason: "A valid contact email is required.", field: "contactEmail" };
    }
    return this.quoteSailing(sailingId, containerType, containerCount);
  }

  reserveSlot(args) {
    const check = this.checkReservation(args);
    if (!check.ok) {
      return check;
    }
    const sailing = this.findSailing(check.sailingId);
    sailing.availableTeu -= check.teuNeeded;
    const bookingRef = `PL-${this.nextSeq}`;
    this.nextSeq += 1;
    const record = {
      bookingRef,
      ...check,
      companyName: String(args.companyName).trim(),
      contactEmail: String(args.contactEmail).trim(),
      createdAt: new Date().toISOString(),
    };
    this.reservations.push(record);
    this.selected = record;
    this.version += 1;
    this.notify();
    return {
      ok: true,
      bookingRef,
      vessel: check.vessel,
      route: check.route,
      etd: check.etd,
      totalUsd: check.totalUsd,
      remainingTeu: sailing.availableTeu,
      version: this.version,
    };
  }

  getState(contactDetails = {}) {
    return {
      version: this.version,
      containers: CarrierData.CONTAINERS,
      sailings: this.sailings.map(s => ({ ...s })),
      selectedSailing: this.selected,
      reservationsCount: this.reservations.length,
      reservations: this.reservations.map(r => ({
        bookingRef: r.bookingRef,
        sailingId: r.sailingId,
        route: r.route,
        containerType: r.containerType,
        containerCount: r.containerCount,
        totalUsd: r.totalUsd,
      })),
      ...contactDetails,
    };
  }
}
