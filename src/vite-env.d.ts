/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FORGE_URL?: string;
  readonly VITE_RAG_URL?: string;
  readonly VITE_LORA_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
