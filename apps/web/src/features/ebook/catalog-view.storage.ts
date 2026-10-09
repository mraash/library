import { type CatalogView, catalogViewSchema } from './catalog';

const STORAGE_KEY = 'coorpus.catalog-view';

const DEFAULT_VIEW: CatalogView = 'grid';

/**
 * The catalog opens in the view it was last left in, on this device. Every
 * access is guarded: storage throws in a browser that blocks site data.
 */
export function readStoredCatalogView(): CatalogView {
    try {
        const parsed = catalogViewSchema.safeParse(
            localStorage.getItem(STORAGE_KEY),
        );

        return parsed.success ? parsed.data : DEFAULT_VIEW;
    } catch {
        return DEFAULT_VIEW;
    }
}

export function storeCatalogView(view: CatalogView): void {
    try {
        localStorage.setItem(STORAGE_KEY, view);
    } catch {
        // Without storage the catalog opens in the default view next time.
    }
}
