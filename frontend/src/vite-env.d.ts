/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Address shown on the Terms and Privacy pages. */
  readonly VITE_CONTACT_EMAIL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
