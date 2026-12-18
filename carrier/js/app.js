import { CarrierBook } from "./carrier-book.js";

export class App {
  static book = new CarrierBook();

  static page = {
    sailingIds: () => App.book.sailings.map(s => s.id),
    containerIds: () => ["20GP", "40GP", "40HC"],
    getState: () => {
      const origin = document.querySelector("#carrier-origin-filter")?.value || "";
      const dest = document.querySelector("#carrier-dest-filter")?.value || "";
      return {
        ...App.book.getState({
          dispatchDesk: document.querySelector("#carrier-contact")?.textContent?.trim() || "",
          hubUrl: new URL("../", document.URL).href,
        }),
        activeFilters: { originCode: origin, destCode: dest },
      };
    },
    searchSailings: (originCode, destCode) => ({
      ok: true,
      sailings: App.book.searchSailings(originCode, destCode),
    }),
    selectSailing: (sailingId, containerType, containerCount) => {
      const res = App.book.selectSailing(sailingId, containerType, containerCount);
      if (res.ok) {
        const sSel = document.querySelector("#booking-sailing");
        const cSel = document.querySelector("#booking-container");
        const qInp = document.querySelector("#booking-qty");
        if (sSel) sSel.value = res.selected.sailingId;
        if (cSel) cSel.value = res.selected.containerType;
        if (qInp) qInp.value = String(res.selected.containerCount);
      }
      return res;
    },
    checkReservation: (args) => App.book.checkReservation(args),
    reserveSlot: (args) => App.book.reserveSlot(args),
  };

  static render() {
    const tbody = document.querySelector("#sailings-tbody");
    const origin = document.querySelector("#carrier-origin-filter")?.value || "";
    const dest = document.querySelector("#carrier-dest-filter")?.value || "";
    const rows = App.book.searchSailings(origin, dest);
    if (tbody) {
      tbody.replaceChildren();
      for (const s of rows) {
        const tr = document.createElement("tr");

        const tdSailing = document.createElement("td");
        const strongId = document.createElement("strong");
        strongId.textContent = s.id;
        tdSailing.append(strongId, document.createElement("br"), `${s.vessel} (${s.voyage})`);

        const tdRoute = document.createElement("td");
        tdRoute.append(`${s.originCode} -> ${s.destCode}`, document.createElement("br"), `${s.originName} to ${s.destName}`);

        const tdSched = document.createElement("td");
        tdSched.append(`${s.etd} -> ${s.eta}`, document.createElement("br"), `${s.transitDays} days (Cutoff ${s.cutoff})`);

        const tdRates = document.createElement("td");
        tdRates.append(
          `$${s.rate20gpUsd.toLocaleString()} / $${s.rate40gpUsd.toLocaleString()} / $${s.rate40hcUsd.toLocaleString()}`,
          document.createElement("br"),
          `THC $${s.thcUsd}/ctr`
        );

        const tdTeu = document.createElement("td");
        tdTeu.textContent = `${s.availableTeu} TEU`;

        const tdAction = document.createElement("td");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-secondary pick-sailing";
        btn.textContent = "Select";
        btn.addEventListener("click", () => {
          const cType = document.querySelector("#booking-container")?.value || "40HC";
          const qty = Number(document.querySelector("#booking-qty")?.value || 1);
          const r = App.page.selectSailing(s.id, cType, qty);
          App.showStatus(r.ok ? `Selected ${r.selected.vessel}: $${r.selected.totalUsd.toLocaleString()} USD total.` : r.reason, !r.ok);
        });
        tdAction.append(btn);

        tr.append(tdSailing, tdRoute, tdSched, tdRates, tdTeu, tdAction);
        tbody.append(tr);
      }
    }

    const selBox = document.querySelector("#selected-quote-box");
    if (selBox) {
      const sel = App.book.selected;
      selBox.innerHTML = sel
        ? `<strong>${sel.sailingId} (${sel.vessel})</strong> · ${sel.route} · ${sel.containerCount}× ${sel.containerType} · Ocean $${sel.oceanFreightUsd.toLocaleString()} + THC $${sel.thcUsd.toLocaleString()} = <strong>$${sel.totalUsd.toLocaleString()} USD</strong>`
        : "No sailing selected yet. Pick a vessel row or ask the PacificLine Assistant.";
    }

    const resList = document.querySelector("#carrier-reservations-list");
    if (resList) {
      resList.innerHTML = App.book.reservations.length
        ? App.book.reservations.map(r => `<li><strong>${r.bookingRef}</strong> — ${r.vessel} (${r.route}), ${r.containerCount}× ${r.containerType}, $${r.totalUsd.toLocaleString()} USD (${r.companyName})</li>`).join("")
        : "<li class=\"muted\">No confirmed container reservations yet.</li>";
    }
  }

  static showStatus(message, isError = false) {
    const el = document.querySelector("#carrier-form-status");
    if (el) {
      el.textContent = message;
      el.className = isError ? "status-msg error" : "status-msg ok";
    }
  }

  static init() {
    App.book.onChange = () => App.render();

    const sSel = document.querySelector("#booking-sailing");
    if (sSel && sSel.children.length === 0) {
      for (const s of App.book.sailings) {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = `${s.id} — ${s.originCode}->${s.destCode} (${s.etd})`;
        sSel.append(opt);
      }
    }
    const cSel = document.querySelector("#booking-container");
    if (cSel && cSel.children.length === 0) {
      for (const c of App.page.getState().containers) {
        const opt = document.createElement("option");
        opt.value = c.id;
        opt.textContent = `${c.id} — ${c.label}`;
        cSel.append(opt);
      }
    }
    const contactEl = document.querySelector("#carrier-contact");
    if (contactEl) {
      const desk = App.page.getState().dispatchDesk;
      contactEl.textContent = `${desk.name} · ${desk.address} · ${desk.phone} · ${desk.email}`;
    }

    document.querySelector("#carrier-origin-filter")?.addEventListener("change", () => App.render());
    document.querySelector("#carrier-dest-filter")?.addEventListener("change", () => App.render());
    document.querySelector("#carrier-booking-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const res = App.page.reserveSlot({
        sailingId: document.querySelector("#booking-sailing").value,
        containerType: document.querySelector("#booking-container").value,
        containerCount: Number(document.querySelector("#booking-qty").value),
        companyName: document.querySelector("#booking-company").value,
        contactEmail: document.querySelector("#booking-email").value,
        expectedVersion: App.book.version,
      });
      App.showStatus(res.ok ? `Reserved slot ${res.bookingRef} on ${res.vessel} ($${res.totalUsd.toLocaleString()} USD).` : res.reason, !res.ok);
    });

    App.render();
  }
}

if (typeof document !== "undefined" && document.querySelector("#sailings-tbody")) {
  App.init();
}
