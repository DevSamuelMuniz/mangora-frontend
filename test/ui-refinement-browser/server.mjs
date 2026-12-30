import { createServer } from "vite";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
const folder = fileURLToPath(new URL(".", import.meta.url));
const project = resolve(folder, "../..");
const server = await createServer({
  cacheDir: process.env.MANGORA_UI_TEST_CACHE,
  configFile: false, root: folder, define: { "process.env.NEXT_PUBLIC_GA_ID": JSON.stringify("") }, publicDir: resolve(project, "public"), esbuild: { jsx: "automatic" },
  resolve: { alias: [
    { find: "next/navigation", replacement: resolve(project, "test/billing-browser/navigation.tsx") },
    { find: "next/link", replacement: resolve(project, "test/billing-browser/link.tsx") },
    { find: "next/image", replacement: resolve(project, "test/ui-refinement-browser/image.tsx") },
    { find: "@", replacement: project },
  ] },
  server: { host: "127.0.0.1", port: Number(process.env.MANGORA_UI_TEST_PORT ?? 4182), strictPort: true, fs: { allow: [project] } },
});
await server.listen();
