import { CustomsBook } from "./customs-book.js";
import { CUSTOMS_CONTACT } from "./customs-data.js";

class CustomsApp {
  constructor() {
    this.book = new CustomsBook();
  }

  hsCodes() {
    return this.book.schedules.map((item) => item.hsCode);
  }

  destPorts() {
    return this.book.destPorts.map((item) => item.code);
  }

  agreements() {
    return [...this.book.agreements];
  }

  getState() {
    return {
      ...this.book.getState(),
      contact: { ...CUSTOMS_CONTACT },
      hubUrl: "../index.html",
      carrierUrl: "../carrier/index.html",
    };
  }

  calculateDuty(args) {
    return this.book.calculateDuty(args || {});
  }

  draftDossier(args) {
    const result = this.book.draftDossier(args || {});
    if (result.ok && typeof document !== "undefined") {
      this.syncInputsFromDraft();
      this.renderQuoteBox(result.calculation);
      this.setStatus(`Drafted tariff calculation for HS ${result.calculation.hsCode} to ${result.calculation.destPort}.`);
    }
    return result;
  }

  checkPrecheck(args) {
    return this.book.checkPrecheck(args);
  }

  filePrecheck(args) {
    const result = this.book.filePrecheck(args);
    if (result.ok && typeof document !== "undefined") {
      this.syncInputsFromDraft();
      this.renderQuoteBox(this.book.calculateDuty(this.book.selectedDraft));
      this.renderFilings();
      this.setStatus(`Pre-check filed: ${result.filing.filingRef} (${result.filing.appliedScheme}).`);
    }
    return result;
  }

  mount() {
    if (typeof document === "undefined") {
      return;
    }
    this.populateControls();
    this.bindEvents();
    this.renderSchedules();
    this.syncInputsFromDraft();
    this.renderQuoteBox(this.book.calculateDuty(this.book.selectedDraft));
    this.renderFilings();
    const contactEl = document.querySelector("#customs-contact");
    if (contactEl) {
      contactEl.textContent = `${CUSTOMS_CONTACT.desk} · ${CUSTOMS_CONTACT.office} · ${CUSTOMS_CONTACT.phone} · ${CUSTOMS_CONTACT.email}`;
    }
  }

  populateControls() {
    const hsSelect = document.querySelector("#customs-hs");
    if (hsSelect && hsSelect.children.length === 0) {
      for (const s of this.book.schedules) {
        const opt = document.createElement("option");
        opt.value = s.hsCode;
        opt.textContent = `${s.hsCode} — ${s.description} (${s.originCountry})`;
        hsSelect.append(opt);
      }
    }
    const destSelect = document.querySelector("#customs-dest");
    if (destSelect && destSelect.children.length === 0) {
      for (const p of this.book.destPorts) {
        const opt = document.createElement("option");
        opt.value = p.code;
        opt.textContent = `${p.code} — ${p.name}`;
        destSelect.append(opt);
      }
    }
  }

  bindEvents() {
    const form = document.querySelector("#customs-form");
    if (form) {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const result = this.filePrecheck({
          hsCode: document.querySelector("#customs-hs")?.value,
          destPort: document.querySelector("#customs-dest")?.value,
          agreement: document.querySelector("#customs-agreement")?.value,
          cifUsd: Number(document.querySelector("#customs-cif")?.value || 0),
          shipperName: document.querySelector("#customs-shipper")?.value,
          invoiceRef: document.querySelector("#customs-invoice")?.value,
          expectedVersion: this.book.version,
        });
        if (!result.ok) {
          this.setStatus(result.reason, true);
        }
      });
    }

    for (const id of ["#customs-hs", "#customs-dest", "#customs-agreement", "#customs-cif"]) {
      const el = document.querySelector(id);
      if (el) {
        el.addEventListener("change", () => {
          const calc = this.draftDossier({
            hsCode: document.querySelector("#customs-hs")?.value,
            destPort: document.querySelector("#customs-dest")?.value,
            agreement: document.querySelector("#customs-agreement")?.value,
            cifUsd: Number(document.querySelector("#customs-cif")?.value || 0),
          });
          if (!calc.ok) {
            this.setStatus(calc.reason, true);
          }
        });
      }
    }
  }

  syncInputsFromDraft() {
    const draft = this.book.selectedDraft;
    const hsEl = document.querySelector("#customs-hs");
    const destEl = document.querySelector("#customs-dest");
    const agEl = document.querySelector("#customs-agreement");
    const cifEl = document.querySelector("#customs-cif");
    if (hsEl) hsEl.value = draft.hsCode;
    if (destEl) destEl.value = draft.destPort;
    if (agEl) agEl.value = draft.agreement;
    if (cifEl) cifEl.value = String(draft.cifUsd);
  }

  renderSchedules() {
    const tbody = document.querySelector("#hs-tbody");
    if (!tbody) return;
    tbody.replaceChildren();
    for (const s of this.book.schedules) {
      const tr = document.createElement("tr");
      const cells = [
        s.hsCode,
        s.description,
        s.originCountry,
        `${s.mfnRatePct}%`,
        `${s.evftaRatePct}%`,
        `${s.rcepRatePct}%`,
        `$${s.inspectionFeeUsd + s.brokerageFeeUsd}`,
        s.certificateRequired,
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
      btn.className = "select-hs-btn";
      btn.textContent = "Use HS";
      btn.addEventListener("click", () => {
        this.draftDossier({
          hsCode: s.hsCode,
          destPort: document.querySelector("#customs-dest")?.value || "NLRTM",
          agreement: document.querySelector("#customs-agreement")?.value || "EVFTA",
          cifUsd: Number(document.querySelector("#customs-cif")?.value || 35000),
        });
      });
      tdAction.append(btn);
      tr.append(tdAction);
      tbody.append(tr);
    }
  }

  renderQuoteBox(calc) {
    const box = document.querySelector("#customs-quote-box");
    if (!box || !calc?.ok) return;
    box.innerHTML = `
      <strong>HS ${calc.hsCode} (${calc.description}) -> ${calc.destPort}</strong><br>
      Scheme: ${calc.appliedScheme} · Duty rate: ${calc.dutyRatePct}% ($${calc.dutyUsd.toLocaleString()} USD)<br>
      Inspection $${calc.inspectionFeeUsd} + Brokerage $${calc.brokerageFeeUsd} ·
      <strong>Total Clearance Payable: $${calc.totalCustomsPayableUsd.toLocaleString()} USD</strong>
      ${calc.preferentialSavingsUsd > 0 ? `<br>Preferential savings vs MFN: $${calc.preferentialSavingsUsd.toLocaleString()} USD` : ""}<br>
      Required docs: ${calc.docsRequired.join(", ")}
    `;
  }

  renderFilings() {
    const list = document.querySelector("#customs-filings-list");
    if (!list) return;
    list.innerHTML = "";
    for (const f of this.book.filings) {
      const li = document.createElement("li");
      li.innerHTML = `<strong>${f.filingRef}</strong> · HS ${f.hsCode} -> ${f.destPort} (${f.agreement}) · $${f.totalCustomsUsd.toLocaleString()} USD · ${f.shipperName} (${f.invoiceRef})`;
      list.append(li);
    }
  }

  setStatus(message, isError = false) {
    const el = document.querySelector("#customs-form-status");
    if (!el) return;
    el.textContent = message;
    el.style.background = isError ? "#fdf1e6" : "";
    el.style.color = isError ? "#8a3f07" : "";
  }
}

export class App {
  static page = new CustomsApp();
}

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", () => App.page.mount());
}
