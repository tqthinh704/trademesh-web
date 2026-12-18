import { App } from "./js/app.js";

/**
 * Boots the PacificLine Freight browser runtime inside #agent-app.
 */
export class AssistantMount {
  static GREETING = "I can search PacificLine container sailings (VNSGN, SGSIN, CNSHA), compare 20GP/40GP/40HC freight and THC charges, select a sailing in the calculator, and reserve container slots with your confirmation.";

  static DIALOGS = {
    "reserve_container_slot": {
      title: "Reserve this container slot?",
      sentence: "We will allocate the TEU capacity below on this vessel sailing. No freight charges are billed online.",
      confirm: "Reserve container slot",
      decline: "Don't reserve",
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
      status.textContent = "The assistant could not load. You can still use the carrier calculator directly.";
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
    const checked = App.page.checkReservation(request.args);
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
        "Vessel & Voyage": `${checked.vessel} (${checked.voyage})`,
        "Route": checked.route,
        "ETD": checked.etd,
        "Allocation": `${checked.containerCount} x ${checked.containerType} (${checked.teuNeeded} TEU)`,
        "Shipper": request.args.companyName,
        "Ocean Freight": `$${checked.oceanFreightUsd}`,
        "THC": `$${checked.thcUsd}`,
        "Total Quote": `$${checked.totalUsd} USD`,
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
