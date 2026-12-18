import { HS_SCHEDULES, DEST_PORTS, AGREEMENTS, INITIAL_CUSTOMS_FILINGS } from "./customs-data.js";

export class CustomsBook {
  constructor() {
    this.version = 1;
    this.schedules = HS_SCHEDULES.map((item) => ({ ...item, docsRequired: [...item.docsRequired] }));
    this.destPorts = DEST_PORTS.map((port) => ({ ...port }));
    this.agreements = [...AGREEMENTS];
    this.filings = INITIAL_CUSTOMS_FILINGS.map((filing) => ({ ...filing }));
    this.nextSeq = 204;
    this.selectedDraft = {
      hsCode: "6109.10",
      destPort: "NLRTM",
      agreement: "EVFTA",
      cifUsd: 35000,
    };
  }

  findSchedule(hsCode) {
    const clean = String(hsCode || "").trim();
    return this.schedules.find((item) => item.hsCode === clean) || null;
  }

  findPort(destPort) {
    const code = String(destPort || "").trim().toUpperCase();
    return this.destPorts.find((port) => port.code === code) || null;
  }

  calculateDuty({ hsCode, destPort, agreement, cifUsd }) {
    const schedule = this.findSchedule(hsCode);
    if (!schedule) {
      return { ok: false, reason: `Unknown HS code '${hsCode}'. Available HS codes: ${this.schedules.map((s) => s.hsCode).join(", ")}.`, field: "hsCode" };
    }
    const port = this.findPort(destPort || "NLRTM");
    if (!port) {
      return { ok: false, reason: `Unsupported destination port '${destPort}'.`, field: "destPort" };
    }
    const cif = Number(cifUsd);
    if (!Number.isFinite(cif) || cif < 100 || cif > 5000000) {
      return { ok: false, reason: "CIF value must be between $100 and $5,000,000 USD.", field: "cifUsd" };
    }
    const resolvedAgreement = String(agreement || port.defaultAgreement).trim().toUpperCase();
    if (!this.agreements.includes(resolvedAgreement)) {
      return { ok: false, reason: `Unsupported trade agreement '${resolvedAgreement}'. Use EVFTA, RCEP, or MFN.`, field: "agreement" };
    }

    let dutyRatePct = schedule.mfnRatePct;
    let appliedScheme = "MFN Standard";
    if (resolvedAgreement === "EVFTA" && (port.code === "NLRTM" || port.code === "DEHAM") && schedule.originCountry === "VN") {
      dutyRatePct = schedule.evftaRatePct;
      appliedScheme = "EVFTA Preferential (EUR.1 / REX)";
    } else if (resolvedAgreement === "RCEP") {
      dutyRatePct = schedule.rcepRatePct;
      appliedScheme = "RCEP Regional Rate";
    } else if (port.code === "USLAX" && schedule.usSection301Pct > 0) {
      dutyRatePct = schedule.mfnRatePct + schedule.usSection301Pct;
      appliedScheme = "US MFN + Section 301";
    }

    const dutyUsd = Math.round((cif * dutyRatePct) / 100);
    const totalClearanceFeesUsd = schedule.inspectionFeeUsd + schedule.brokerageFeeUsd;
    const estimatedVatUsd = port.importVatPct > 0 ? Math.round(((cif + dutyUsd) * port.importVatPct) / 100) : 0;
    const mfnComparisonUsd = Math.round((cif * schedule.mfnRatePct) / 100);
    const preferentialSavingsUsd = Math.max(0, mfnComparisonUsd - dutyUsd);

    return {
      ok: true,
      hsCode: schedule.hsCode,
      description: schedule.description,
      originCountry: schedule.originCountry,
      destPort: port.code,
      destName: port.name,
      agreement: resolvedAgreement,
      appliedScheme,
      cifUsd: cif,
      dutyRatePct,
      dutyUsd,
      inspectionFeeUsd: schedule.inspectionFeeUsd,
      brokerageFeeUsd: schedule.brokerageFeeUsd,
      totalClearanceFeesUsd,
      totalCustomsPayableUsd: dutyUsd + totalClearanceFeesUsd,
      estimatedImportVatPct: port.importVatPct,
      estimatedImportVatUsd: estimatedVatUsd,
      preferentialSavingsUsd,
      certificateRequired: schedule.certificateRequired,
      docsRequired: [...schedule.docsRequired],
    };
  }

  draftDossier({ hsCode, destPort, agreement, cifUsd }) {
    const calc = this.calculateDuty({ hsCode, destPort, agreement, cifUsd });
    if (!calc.ok) {
      return calc;
    }
    this.selectedDraft = {
      hsCode: calc.hsCode,
      destPort: calc.destPort,
      agreement: calc.agreement,
      cifUsd: calc.cifUsd,
    };
    return { ok: true, draft: { ...this.selectedDraft }, calculation: calc };
  }

  checkPrecheck(args) {
    const shipperName = String(args?.shipperName || "").trim();
    const invoiceRef = String(args?.invoiceRef || "").trim();
    const expectedVersion = Number(args?.expectedVersion);

    if (shipperName.length < 2) {
      return { ok: false, reason: "Shipper / exporter legal name is required.", field: "shipperName" };
    }
    if (invoiceRef.length < 3) {
      return { ok: false, reason: "Commercial invoice reference is required (e.g., INV-2026-901).", field: "invoiceRef" };
    }
    if (Number.isInteger(expectedVersion) && expectedVersion !== this.version) {
      return {
        ok: false,
        reason: `Tariff desk state changed (expected v${expectedVersion}, current v${this.version}). Read customs state again.`,
        field: "expectedVersion",
      };
    }
    return this.calculateDuty({
      hsCode: args.hsCode,
      destPort: args.destPort,
      agreement: args.agreement,
      cifUsd: args.cifUsd,
    });
  }

  filePrecheck(args) {
    const checked = this.checkPrecheck(args);
    if (!checked.ok) {
      return checked;
    }
    const filingRef = `CUST-${this.nextSeq++}`;
    this.version += 1;
    this.selectedDraft = {
      hsCode: checked.hsCode,
      destPort: checked.destPort,
      agreement: checked.agreement,
      cifUsd: checked.cifUsd,
    };

    const filing = {
      filingRef,
      hsCode: checked.hsCode,
      description: checked.description,
      destPort: checked.destPort,
      agreement: checked.agreement,
      appliedScheme: checked.appliedScheme,
      cifUsd: checked.cifUsd,
      dutyRatePct: checked.dutyRatePct,
      dutyUsd: checked.dutyUsd,
      totalCustomsUsd: checked.totalCustomsPayableUsd,
      shipperName: String(args.shipperName).trim(),
      invoiceRef: String(args.invoiceRef).trim(),
      certificateRequired: checked.certificateRequired,
      status: "precheck_submitted",
    };
    this.filings.unshift(filing);

    return {
      ok: true,
      version: this.version,
      filing,
    };
  }

  getState() {
    return {
      version: this.version,
      schedules: this.schedules.map((s) => ({ ...s })),
      destPorts: this.destPorts.map((p) => ({ ...p })),
      agreements: [...this.agreements],
      selectedDraft: { ...this.selectedDraft },
      filingsCount: this.filings.length,
      filings: this.filings.map((f) => ({ ...f })),
    };
  }
}
