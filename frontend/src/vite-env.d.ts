/// <reference types="vite/client" />

// The VITE_ settings the app reads (FRONTEND.md section 23). They're public: never secrets.
interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
