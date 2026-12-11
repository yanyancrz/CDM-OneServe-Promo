(function () {
  "use strict";
  var launcher = document.getElementById("servyLauncher");
  var panel = document.getElementById("servyChat");
  var close = document.getElementById("servyClose");
  var messages = document.getElementById("servyMessages");
  var form = document.getElementById("servyForm");
  var input = document.getElementById("servyInput");
  var suggestions = document.getElementById("servySuggestions");
  var prompt = launcher && launcher.querySelector(".servy-prompt");
  var model = launcher && launcher.querySelector("model-viewer");
  var closeTimer = null;
  var promptTimer = null;
  var nextPromptTimer = null;
  var waveWaitHandler = null;
  if (!launcher || !panel || !messages || !form) return;

  function showPromptOnWave() {
    if (!prompt || launcher.hidden) return;
    if (promptTimer) window.clearTimeout(promptTimer);
    prompt.classList.add("is-visible");
    promptTimer = window.setTimeout(function () {
      prompt.classList.remove("is-visible");
      promptTimer = null;
    }, 1500);
  }

  function clearScheduledPrompt() {
    if (nextPromptTimer) window.clearTimeout(nextPromptTimer);
    nextPromptTimer = null;
    if (model && waveWaitHandler) model.removeEventListener("loop", waveWaitHandler);
    waveWaitHandler = null;
  }

  function showPromptOnNextWave() {
    nextPromptTimer = null;
    if (!prompt || !model || launcher.hidden) return;

    var duration = model.duration || 4;
    var phase = ((model.currentTime % duration) + duration) % duration;
    if (phase > 2.6) {
      waveWaitHandler = function () {
        waveWaitHandler = null;
        nextPromptTimer = window.setTimeout(showPromptOnNextWave, 300);
      };
      model.addEventListener("loop", waveWaitHandler, { once: true });
      return;
    }
    if (phase < 0.25) {
      nextPromptTimer = window.setTimeout(showPromptOnNextWave, (0.3 - phase) * 1000);
      return;
    }

    showPromptOnWave();
    nextPromptTimer = window.setTimeout(showPromptOnNextWave, 30000);
  }

  if (model && prompt) {
    var beginPromptCycle = function () {
      nextPromptTimer = window.setTimeout(showPromptOnNextWave, 300);
    };
    if (model.loaded) beginPromptCycle();
    else model.addEventListener("load", beginPromptCycle, { once: true });
  }

  function addMessage(text, who) {
    var item = document.createElement("p");
    item.className = "servy-message" + (who === "user" ? " user" : "");
    item.textContent = text;
    messages.appendChild(item);
    messages.scrollTop = messages.scrollHeight;
  }

  function answer(raw) {
    var question = raw.toLowerCase();
    if (/install|download|home screen|home-screen|add to home|apk|app icon/.test(question)) {
      if (/iphone|ipad|ios|safari/.test(question)) {
        return "On iPhone or iPad, open the official OneServe link in Safari. Tap Share, choose Add to Home Screen, then tap Add.";
      }
      if (/android|chrome/.test(question)) {
        return "On Android, open the official OneServe link in Chrome and let it load. Tap Install App if prompted, or open Chrome's three-dot menu and choose Install app or Add to Home screen.";
      }
      return "On iPhone or iPad, use Safari: tap Share, then Add to Home Screen. On Android, use Chrome and choose Install app or Add to Home screen. Start from the official OneServe link and wait for it to load first.";
    }
    if (/login|log in|sign.?in|password|account|credentials|register/.test(question)) {
      return "After opening OneServe, sign in with your OneServe account. If you just registered, check your inbox and Spam/Junk folder for login details. For account access help, contact the CDM OneServe administrator through campus channels. Never share your password in this chat.";
    }
    if (/where|link|open oneserve/.test(question)) {
      var url = (window.ONESERVE_CONFIG && window.ONESERVE_CONFIG.app && window.ONESERVE_CONFIG.app.url) || "https://portal.cdmconnect.online/";
      return "Open the official OneServe app here: " + url;
    }
    return "I can help with installing OneServe on Android or iPhone/iPad, and basic sign-in steps. Try ‘How do I install OneServe?’ or ‘How do I sign in?’";
  }

  function openChat() {
    if (closeTimer) window.clearTimeout(closeTimer);
    clearScheduledPrompt();
    if (promptTimer) window.clearTimeout(promptTimer);
    if (prompt) prompt.classList.remove("is-visible");
    panel.classList.remove("is-closing");
    launcher.hidden = true;
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    if (!messages.childElementCount) {
      addMessage("Hi! I'm Servy. Ask me how to install OneServe or sign in. I can share setup steps, but can't access accounts or reset passwords.", "bot");
    }
    input.focus();
  }

  function finishClose() {
    if (closeTimer) window.clearTimeout(closeTimer);
    closeTimer = null;
    panel.hidden = true;
    panel.classList.remove("is-closing");
    launcher.hidden = false;
    if (model && prompt) nextPromptTimer = window.setTimeout(showPromptOnNextWave, 30000);
    launcher.focus();
  }

  function closeChat() {
    if (panel.hidden || panel.classList.contains("is-closing")) return;
    launcher.setAttribute("aria-expanded", "false");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishClose();
      return;
    }
    panel.classList.add("is-closing");
    closeTimer = window.setTimeout(finishClose, 190);
  }

  function ask(raw) {
    var question = (raw || "").trim();
    if (!question) return;
    addMessage(question, "user");
    addMessage(answer(question), "bot");
    input.value = "";
  }

  launcher.addEventListener("click", openChat);
  close.addEventListener("click", closeChat);
  panel.addEventListener("animationend", function (event) {
    if (event.target === panel && panel.classList.contains("is-closing")) finishClose();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !panel.hidden) closeChat();
  });
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    ask(input.value);
  });
  suggestions.addEventListener("click", function (event) {
    var button = event.target.closest("[data-servy-ask]");
    if (button) ask(button.getAttribute("data-servy-ask"));
  });
})();
