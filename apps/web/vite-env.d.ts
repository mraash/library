/// <reference types="vite/client" />

/** A catalog that @lingui/vite-plugin compiles when it is imported. */
declare module '*.po' {
    import type { Messages } from '@lingui/core';

    export const messages: Messages;
}
