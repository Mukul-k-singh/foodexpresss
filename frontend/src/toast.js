export const toast = (message) =>
  window.dispatchEvent(new CustomEvent("notice", { detail: message }));
