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
  build: {
    assetsInlineLimit: 0,
    // The licences of the fonts and of React ask for their text to go with each copy.
    license: { fileName: "licenses.txt" },
    // In kilobytes. The page gets the bounds for the ages after the rest, and they are that large.
    chunkSizeWarningLimit: 1000,
  },
  // The published results lie beside this folder.
  server: { fs: { allow: [".."] } },
});
