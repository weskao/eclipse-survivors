/// <reference types="vite/client" />
declare const __APP_VERSION__: string

interface ImportMetaEnv {
  readonly VITE_ES4_HALL?: '0' | '1'
  readonly VITE_ES5_ARCHIVE_PREVIEW?: '0' | '1'
  readonly VITE_ES4_APPROVED_NATIVE_HERO_RIGS?: '0' | '1'
}
