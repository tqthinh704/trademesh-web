import { App } from "./js/app.js";

/**
 * Boots the ASEAN Customs Desk browser runtime inside #agent-app.
 */
export class AssistantMount {
  static GREETING = "I can calculate HS duties under EVFTA, RCEP, and MFN, verify required origin certificates (EUR.1, REX, Phytosanitary), update the dossier calculator, and file customs pre-checks after your confirmation.";

  static DIALOGS = {
    "file_customs_precheck": {
      title: "File this customs pre-check?",
      sentence: "We will record the pre-check declaration below in the customs queue. No external government submission or duty payment occurs here.",
      confirm: "File customs pre-check",
      decline: "Don't file",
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
      status.textContent = "The assistant could not load. You can still use the customs calculator directly.";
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
    const checked = App.page.checkPrecheck(request.args);
    if (!checked.ok) {
      return null;
    }
    return {
      title: copy.title,
      sentence: copy.sentence,
      confirm: copy.confirm,
      decline: copy.decline,
      exact: `${request.tool}(${JSON.stringify(request.args)})`,
      details: {
        "HS Code": `${checked.hsCode} — ${checked.description}`,
        "Destination": `${checked.destPort} (${checked.destName})`,
        "Scheme": checked.appliedScheme,
        "CIF Value": `$${checked.cifUsd.toLocaleString()} USD`,
        "Duty": `${checked.dutyRatePct}% ($${checked.dutyUsd.toLocaleString()} USD)`,
        "Clearance Fees": `$${checked.totalClearanceFeesUsd} USD`,
        "Total Customs Payable": `$${checked.totalCustomsPayableUsd.toLocaleString()} USD`,
        "Shipper / Invoice": `${request.args.shipperName} / ${request.args.invoiceRef}`,
      },
    };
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
