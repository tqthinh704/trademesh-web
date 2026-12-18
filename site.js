import { App } from "./js/app.js";

/**
 * Boots the TradeMesh Export Desk browser runtime inside #agent-app.
 */
export class AssistantMount {
  static GREETING = "I coordinate export shipments across TradeMesh corridors (FOB/CIF/DDP), query PacificLine Freight for live container sailings, check EVFTA/RCEP duties via ASEAN Customs Desk, and book or cancel shipments with your confirmation.";

  static DIALOGS = {
    "place_shipment_booking": {
      title: "Confirm export shipment booking?",
      sentence: "We will record the export coordination booking below. Ocean slot and customs pre-checks are arranged separately on their partner pages.",
      confirm: "Confirm shipment",
      decline: "Don't book",
    },
    "cancel_shipment_booking": {
      title: "Cancel this export shipment?",
      sentence: "We will mark this shipment cancelled and apply the 5% administrative fee shown below.",
      confirm: "Cancel shipment",
      decline: "Keep shipment",
    },
  };

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      const needsKey = AssistantMount.needsKey(booted.engine);
      status.textContent = needsKey
        ? "Assistant needs your AI provider key. Add it in AI model settings below."
        : "Assistant connected to this page.";
      if (!needsKey) {
        AssistantMount.greet();
      }
      return booted.engine;
    } catch (error) {
      status.textContent = "The assistant could not load. You can still use the shipment desk directly.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  static needsKey(engine) {
    return !engine.mockLLM
      && !engine.publisherFundedLLM
      && (!engine.byokKey || engine.byokKey === "demo");
  }

  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  static consent(request) {
    return AssistantMount.defaultConsent(request).then((decision) => {
      AssistantMount.keepFocusInChat();
      return decision;
    });
  }

  static review(request) {
    const copy = AssistantMount.DIALOGS[request.tool];
    if (!copy) {
      return AssistantMount.defaultReview(request);
    }
    const content = AssistantMount.reviewDetails(request, copy);
    if (!content) {
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      AssistantMount.openDialog(content, resolve);
    }).then((confirmed) => {
      AssistantMount.keepFocusInChat();
      return confirmed;
    });
  }

  static reviewDetails(request, copy) {
    if (request.tool === "place_shipment_booking") {
      const checked = App.page.checkPlaceBooking(request.args);
      if (!checked.ok) return null;
      return {
        title: copy.title,
        sentence: copy.sentence,
        confirm: copy.confirm,
        decline: copy.decline,
        exact: `${request.tool}(${JSON.stringify(request.args)})`,
        details: {
          "Corridor": checked.corridorLabel,
          "Incoterm": `${checked.incoterm} (${checked.incotermName})`,
          "Equipment": `${checked.containerCount} x ${checked.containerType}`,
          "Declared Value": `$${checked.cargoValueUsd.toLocaleString()} USD`,
          "Shipper": request.args.shipperCompany,
          "Total Hub Fee": `$${checked.totalHubFeeUsd.toLocaleString()} USD`,
          "Cancel Admin Fee": `$${checked.cancellationFeeUsd} USD`,
        },
      };
    }

    if (request.tool === "cancel_shipment_booking") {
      const checked = App.page.checkCancelBooking(request.args);
      if (!checked.ok) return null;
      return {
        title: copy.title,
        sentence: copy.sentence,
        confirm: copy.confirm,
        decline: copy.decline,
        exact: `${request.tool}(${JSON.stringify(request.args)})`,
        details: {
          "Booking Code": checked.shipment.bookingCode,
          "Corridor": checked.shipment.corridorId,
          "Shipper": checked.shipment.shipperCompany,
          "Total Hub Fee": `$${checked.shipment.totalHubFeeUsd.toLocaleString()} USD`,
          "Cancellation Admin Fee": `$${checked.shipment.cancellationFeeUsd} USD`,
        },
      };
    }

    return null;
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      exact.open = true;
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
