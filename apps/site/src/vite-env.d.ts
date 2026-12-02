/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_URL?: string | undefined;
  readonly VITE_SITE_BASE?: string | undefined;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
