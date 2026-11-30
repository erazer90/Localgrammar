import { createEngineHost } from "./host.js";

const host = createEngineHost();

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!["worker.check", "worker.warm"].includes(message?.action) || sender.id !== chrome.runtime.id || sender.tab
      || (sender.url && sender.url !== chrome.runtime.getURL("background.js"))) return;
  if (Number.isFinite(message.idleMinutes)) host.setIdleMinutes(message.idleMinutes);
  (message.action === "worker.warm" ? host.warm(message.payload) : host.check(message.payload)).then(reply);
  return true;
});
