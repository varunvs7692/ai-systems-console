import { defineConfig, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";

declare const process: { env: Record<string, string | undefined> };

function buildServerProxy(prefix: string, target: string, apiKeyEnv: string): ProxyOptions {
  const secret = process.env[apiKeyEnv] || process.env.BACKEND_API_KEY;
  return {
    target,
    changeOrigin: true,
    rewrite: (path) => path.replace(new RegExp(`^${prefix}`), ""),
    configure: (proxy) => {
      if (!secret) return;
      proxy.on("proxyReq", (proxyReq) => {
        proxyReq.setHeader("Authorization", `Bearer ${secret}`);
      });
    },
  };
}

const sharedProxy: Record<string, ProxyOptions> = {
  "/proxy/forge": buildServerProxy(
    "/proxy/forge",
    process.env.FORGE_UPSTREAM_URL || "http://127.0.0.1:8000",
    "FORGE_API_KEY"
  ),
  "/proxy/rag": buildServerProxy(
    "/proxy/rag",
    process.env.RAG_UPSTREAM_URL || "http://127.0.0.1:8001",
    "RAG_API_KEY"
  ),
  "/proxy/lora": buildServerProxy(
    "/proxy/lora",
    process.env.LORA_UPSTREAM_URL || "http://127.0.0.1:8002",
    "LORA_API_KEY"
  ),
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: "127.0.0.1",
    proxy: sharedProxy,
  },
  preview: {
    port: 3000,
    host: "127.0.0.1",
    proxy: sharedProxy,
  },
});
