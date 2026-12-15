import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://notioneducation.com",
  trailingSlash: "never",
  build: { format: "file", inlineStylesheets: "always" },
  compressHTML: true,
});
