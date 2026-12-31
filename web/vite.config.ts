import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** The published page gets nothing from other places, and sends nothing. The browser enforces it. */
const policy: Plugin = {
  name: "content-security-policy",
  apply: "build",
  transformIndexHtml: () => [{
    tag: "meta",
    attrs: {
      "http-equiv": "Content-Security-Policy",
      content: "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'",
    },
    injectTo: "head-prepend",
  }],
};

export default defineConfig({
  // The same files work at any address, also in a folder of a site.
  base: "./",
  plugins: [react(), policy],
  // The licences of the fonts and of React ask for their text to go with each copy.
  build: { assetsInlineLimit: 0, license: { fileName: "licenses.txt" } },
  // The published results lie beside this folder.
  server: { fs: { allow: [".."] } },
});
