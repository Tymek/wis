import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

export default defineConfig({
  base: "./",
  plugins: [svelte()],
  server: { port: 5000, strictPort: true },
  preview: { port: 5000, strictPort: true },
});
