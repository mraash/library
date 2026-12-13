import { dirname, join } from 'node:path';

import { createCanvas } from '@napi-rs/canvas';

type PdfJs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

/** The box the first page is drawn into, its proportions kept. */
const COVER_MAX_WIDTH = 1000;
const COVER_MAX_HEIGHT = 1500;
/** A quality at which a drawn page shows no visible JPEG artifacts. */
const COVER_JPEG_QUALITY = 85;

const PDFJS_DIRECTORY = dirname(require.resolve('pdfjs-dist/package.json'));

/** pdf.js is an ES module, so it is imported once, on first use. */
let pdfJs: Promise<PdfJs> | null = null;

function loadPdfJs(): Promise<PdfJs> {
    pdfJs ??= import('pdfjs-dist/legacy/build/pdf.mjs');

    return pdfJs;
}

/**
 * The document's first page drawn as a JPEG image, or null when the
 * document cannot be opened without a password.
 */
export async function renderFirstPage(data: Buffer): Promise<Buffer | null> {
    const pdf = await loadPdfJs();
    const loadingTask = pdf.getDocument({
        // pdf.js may take over the buffer it is given, so it gets a copy.
        data: new Uint8Array(data),
        standardFontDataUrl: directoryUrl('standard_fonts'),
        cMapUrl: directoryUrl('cmaps'),
        iccUrl: directoryUrl('iccs'),
        wasmUrl: directoryUrl('wasm'),
        verbosity: pdf.VerbosityLevel.ERRORS,
    });

    try {
        const document = await loadingTask.promise;
        const page = await document.getPage(1);
        const unscaled = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({
            scale: Math.min(
                COVER_MAX_WIDTH / unscaled.width,
                COVER_MAX_HEIGHT / unscaled.height,
            ),
        });
        const canvas = createCanvas(
            Math.round(viewport.width),
            Math.round(viewport.height),
        );

        // pdf.js names a DOM canvas here; in Node it draws on a napi-rs one.
        await page.render({ canvas, viewport }).promise;

        return await canvas.encode('jpeg', COVER_JPEG_QUALITY);
    } catch (error) {
        if (error instanceof pdf.PasswordException) {
            return null;
        }

        throw error;
    } finally {
        await loadingTask.destroy();
    }
}

/** pdf.js reads these directories from disk and expects a trailing slash. */
function directoryUrl(name: string): string {
    return `${join(PDFJS_DIRECTORY, name)}/`;
}
