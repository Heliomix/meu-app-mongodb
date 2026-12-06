import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
  resolve: {
    tsconfigPaths: true,
    dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-query"],
  },
  plugins: [
    tailwindcss(),
    tanstackStart({
      server: { entry: "server" },
      router: { routeFileIgnorePattern: "\\.test\\.[jt]sx?$" },
    }),
    react(),
    command === "build" &&
      nitro({
        preset: "cloudflare-module",
        cloudflare: {
          deployConfig: true,
          nodeCompat: true,
          wrangler: { name: "mayu-delivery", keep_vars: true },
        },
      }),
  ],
}));
