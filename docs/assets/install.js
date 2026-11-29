(() => {
  const install = document.querySelector("#install-verification");
  if (!install || !install.dataset.sitekey || !install.dataset.verifier) return;

  const retry = document.querySelector("#install-retry");
  const discordLink = document.querySelector("#install-discord");
  const newTabNote = document.querySelector("#install-new-tab");
  const status = document.querySelector("#install-status");
  const challenge = document.querySelector("#install-challenge");
  let widget;
  let pending = false;

  function offerRetry(message) {
    if (discordLink.hasAttribute("href")) return;
    status.textContent = message;
    retry.hidden = false;
    retry.disabled = false;
  }

  function showChallenge() {
    try {
      if (widget !== undefined) {
        window.turnstile.reset(widget);
        return;
      }
      widget = window.turnstile.render(challenge, {
        sitekey: install.dataset.sitekey,
        action: "rt_install",
        theme: "dark",
        size: install.clientWidth < 300 ? "compact" : "flexible",
        appearance: "always",
        callback: verify,
        "expired-callback": () => {
          if (!pending) offerRetry("The security check expired. Please try again.");
        },
        "error-callback": () => {
          if (!pending) offerRetry("The security check couldn’t finish. Please try again.");
          return true;
        },
      });
    } catch {
      offerRetry("The security check couldn’t load. Please try again.");
    }
  }

  function startCheck() {
    retry.disabled = true;
    status.textContent = "Loading the security check…";
    if (window.turnstile) {
      showChallenge();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onerror = () => {
      script.remove();
      offerRetry("The security check couldn’t load. Please try again.");
    };
    script.onload = showChallenge;
    document.head.append(script);
  }

  async function verify(token) {
    if (!token || pending || discordLink.hasAttribute("href")) return;
    pending = true;
    retry.disabled = true;
    status.textContent = "Completing the security check…";
    try {
      const response = await fetch(install.dataset.verifier, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        credentials: "omit",
        body: token,
        signal: AbortSignal.timeout(9000),
      });
      if (!response.ok) throw new Error("Verification rejected");
      const data = await response.json();
      const redirect = new URL(data.redirect);
      if (redirect.origin !== "https://discord.com" || redirect.pathname !== "/oauth2/authorize" ||
          redirect.username || redirect.password ||
          redirect.searchParams.get("client_id") !== "1561527919375814709") {
        throw new Error("Invalid install link");
      }
      discordLink.href = redirect.href;
      discordLink.hidden = false;
      newTabNote.hidden = false;
      if (document.activeElement === retry) discordLink.focus();
      retry.hidden = true;
      challenge.hidden = true;
      status.textContent = "";
    } catch {
      offerRetry("Verification didn’t finish. Please try again.");
    } finally {
      pending = false;
    }
  }

  retry.addEventListener("click", startCheck);
  startCheck();
})();
