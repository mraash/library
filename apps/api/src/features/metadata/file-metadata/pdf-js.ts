export type PdfJs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

/** pdf.js is an ES module, so it is imported once, on first use. */
let pdfJs: Promise<PdfJs> | null = null;

export function loadPdfJs(): Promise<PdfJs> {
    pdfJs ??= import('pdfjs-dist/legacy/build/pdf.mjs');

    return pdfJs;
}
