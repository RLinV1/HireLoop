(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.jfhResumeView = api;
})(globalThis, function () {
  "use strict";

  const PDF = "application/pdf";
  const KEEP_MS = 60000;

  function open(reply, name, env) {
    const bytes = Uint8Array.from(env.atob(reply.base64), (c) => c.charCodeAt(0));
    const pdf = reply.type === PDF;
    const url = env.URL.createObjectURL(new env.Blob([bytes], { type: pdf ? PDF : "application/octet-stream" }));
    env.later(() => env.URL.revokeObjectURL(url), KEEP_MS);
    return pdf ? env.openTab(url) : env.save(url, name);
  }

  return { open };
});
