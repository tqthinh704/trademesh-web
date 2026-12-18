import { ShipmentBook } from "./shipment-book.js";
import { PARTNER_SITES, HUB_CONTACT } from "./trade-data.js";

class HubApp {
  constructor() {
    this.book = new ShipmentBook();
  }

  corridorIds() {
    return this.book.corridors.map((c) => c.corridorId);
  }

  incotermCodes() {
    return this.book.incoterms.map((i) => i.code);
  }

  containerTypes() {
    return this.book.packages.map((p) => p.code);
  }

  getState() {
    return {
      ...this.book.getState(),
      partners: PARTNER_SITES,
      contact: HUB_CONTACT,
      unsupportedCapabilities: [
        "Irrevocable Bank Letters of Credit (L/C)",
        "Cargo surety bonds or bonded warehouse financing",
      ],
    };
  }

  quoteShipment(args) {
    return this.book.quoteShipment(args || {});
  }

  addLeg(args) {
    const result = this.book.addLeg(args || {});
    if (result.ok && typeof document !== "undefined") {
      this.syncInputs();
      this.renderQuoteBox(result.quote);
      this.setStatus(`Staged shipment leg: ${result.quote.corridorLabel} (${result.quote.incoterm}, ${result.quote.containerCount} x ${result.quote.containerType}).`);
    }
    return result;
  }

  checkPlaceBooking(args) {
    return this.book.checkPlaceBooking(args);
  }

  placeBooking(args) {
    const result = this.book.placeBooking(args);
    if (result.ok && typeof document !== "undefined") {
      this.syncInputs();
      this.renderQuoteBox(this.book.quoteShipment(this.book.stagedLeg));
      this.renderShipments();
      this.setStatus(`Confirmed shipment ${result.shipment.bookingCode} (${result.shipment.corridorId}, ${result.shipment.incoterm}).`);
    }
    return result;
  }

  checkCancelBooking(args) {
    return this.book.checkCancelBooking(args);
  }

  cancelBooking(args) {
    const result = this.book.cancelBooking(args);
    if (result.ok && typeof document !== "undefined") {
      this.renderShipments();
      this.setStatus(`Cancelled shipment ${result.bookingCode}. Admin fee: $${result.cancellationFeeUsd} USD.`);
    }
    return result;
  }

  mount() {
    if (typeof document === "undefined") {
      return;
    }
    this.populateControls();
    this.bindEvents();
    this.renderCorridors();
    this.syncInputs();
    this.renderQuoteBox(this.book.quoteShipment(this.book.stagedLeg));
    this.renderShipments();
    const contactEl = document.querySelector("#hub-contact");
    if (contactEl) {
      contactEl.textContent = `${HUB_CONTACT.company} · ${HUB_CONTACT.address} · ${HUB_CONTACT.phone} · ${HUB_CONTACT.email}`;
    }
  }

  populateControls() {
    const corrSel = document.querySelector("#hub-corridor");
    if (corrSel && corrSel.children.length === 0) {
      for (const c of this.book.corridors) {
        const opt = document.createElement("option");
        opt.value = c.corridorId;
        opt.textContent = `${c.corridorId} — ${c.label}`;
        corrSel.append(opt);
      }
    }
    const termSel = document.querySelector("#hub-incoterm");
    if (termSel && termSel.children.length === 0) {
      for (const t of this.book.incoterms) {
        const opt = document.createElement("option");
        opt.value = t.code;
        opt.textContent = `${t.code} — ${t.name}`;
        termSel.append(opt);
      }
    }
    const pkgSel = document.querySelector("#hub-container");
    if (pkgSel && pkgSel.children.length === 0) {
      for (const p of this.book.packages) {
        const opt = document.createElement("option");
        opt.value = p.code;
        opt.textContent = `${p.code} — ${p.name}`;
        pkgSel.append(opt);
      }
    }
  }

  bindEvents() {
    const form = document.querySelector("#hub-booking-form");
    if (form) {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const res = this.placeBooking({
          corridorId: document.querySelector("#hub-corridor")?.value,
          incoterm: document.querySelector("#hub-incoterm")?.value,
          containerType: document.querySelector("#hub-container")?.value,
          containerCount: Number(document.querySelector("#hub-qty")?.value || 1),
          cargoValueUsd: Number(document.querySelector("#hub-value")?.value || 35000),
          hsCode: document.querySelector("#hub-hs")?.value || "6109.10",
          shipperCompany: document.querySelector("#hub-company")?.value,
          contactEmail: document.querySelector("#hub-email")?.value,
          expectedVersion: this.book.version,
        });
        if (!res.ok) {
          this.setStatus(res.reason, true);
        }
      });
    }

    for (const id of ["#hub-corridor", "#hub-incoterm", "#hub-container", "#hub-qty", "#hub-value", "#hub-hs"]) {
      const el = document.querySelector(id);
      if (el) {
        el.addEventListener("change", () => {
          const res = this.addLeg({
            corridorId: document.querySelector("#hub-corridor")?.value,
            incoterm: document.querySelector("#hub-incoterm")?.value,
            containerType: document.querySelector("#hub-container")?.value,
            containerCount: Number(document.querySelector("#hub-qty")?.value || 1),
            cargoValueUsd: Number(document.querySelector("#hub-value")?.value || 35000),
            hsCode: document.querySelector("#hub-hs")?.value || "6109.10",
          });
          if (!res.ok) {
            this.setStatus(res.reason, true);
          }
        });
      }
    }
  }

  syncInputs() {
    const leg = this.book.stagedLeg;
    const setVal = (sel, val) => {
      const el = document.querySelector(sel);
      if (el) el.value = String(val);
    };
    setVal("#hub-corridor", leg.corridorId);
    setVal("#hub-incoterm", leg.incoterm);
    setVal("#hub-container", leg.containerType);
    setVal("#hub-qty", leg.containerCount);
    setVal("#hub-value", leg.cargoValueUsd);
    setVal("#hub-hs", leg.hsCode);
  }

  renderCorridors() {
    const tbody = document.querySelector("#corridors-tbody");
    if (!tbody) return;
    tbody.replaceChildren();
    for (const c of this.book.corridors) {
      const tr = document.createElement("tr");
      const cells = [
        c.corridorId,
        c.label,
        `${c.defaultTransitDays} days`,
        `$${c.baseDrayageUsd}`,
        `$${c.exportDocFeeUsd}`,
        c.carrierSailingHint,
      ];
      cells.forEach((txt, idx) => {
        const td = document.createElement("td");
        if (idx === 0) {
          const strong = document.createElement("strong");
          strong.textContent = txt;
          td.append(strong);
        } else {
          td.textContent = txt;
        }
        tr.append(td);
      });
      const tdAction = document.createElement("td");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stage-corridor-btn";
      btn.textContent = "Stage Corridor";
      btn.addEventListener("click", () => {
        this.addLeg({
          corridorId: c.corridorId,
          incoterm: document.querySelector("#hub-incoterm")?.value || "CIF",
          containerType: document.querySelector("#hub-container")?.value || "40HC",
          containerCount: Number(document.querySelector("#hub-qty")?.value || 1),
          cargoValueUsd: Number(document.querySelector("#hub-value")?.value || 35000),
          hsCode: document.querySelector("#hub-hs")?.value || "6109.10",
        });
      });
      tdAction.append(btn);
      tr.append(tdAction);
      tbody.append(tr);
    }
  }

  renderQuoteBox(quote) {
    const box = document.querySelector("#hub-quote-box");
    if (!box || !quote?.ok) return;
    box.innerHTML = `
      <strong>${quote.corridorLabel} (${quote.incoterm} · ${quote.containerCount} x ${quote.containerType})</strong><br>
      Drayage: $${quote.drayageUsd} · Port handling: $${quote.portHandlingUsd} · Insurance: $${quote.insuranceUsd} · Export coordination: $${quote.coordinatorFeeUsd}<br>
      <strong>TradeMesh Origin &amp; Coordination Fee: $${quote.totalHubFeeUsd.toLocaleString()} USD</strong>
      (Cancel admin fee: $${quote.cancellationFeeUsd})<br>
      <em>Pair with <a href="./carrier/index.html">PacificLine Carrier</a> (${quote.carrierSailingHint}) and <a href="./customs/index.html">ASEAN Customs Desk</a> for landed cost.</em>
    `;
  }

  renderShipments() {
    const list = document.querySelector("#hub-shipments-list");
    if (!list) return;
    list.innerHTML = "";
    for (const s of this.book.shipments) {
      const li = document.createElement("li");
      li.innerHTML = `<strong>${s.bookingCode}</strong> [${s.status.toUpperCase()}] · ${s.corridorId} (${s.incoterm}, ${s.containerCount}x${s.containerType}, HS ${s.hsCode}) · $${s.totalHubFeeUsd.toLocaleString()} · ${s.shipperCompany}`;
      list.append(li);
    }
  }

  setStatus(message, isError = false) {
    const el = document.querySelector("#hub-form-status");
    if (!el) return;
    el.textContent = message;
    el.style.background = isError ? "#fdecea" : "";
    el.style.color = isError ? "#8c1d18" : "";
  }
}

export class App {
  static page = new HubApp();
}

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => App.page.mount());
}
