import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';

const BYTES_PER_KILOBYTE = 1024;
const KILOBYTES_PER_MEGABYTE = 1024;
const MEGABYTES_PER_GIGABYTE = 1024;

/** A size as the design writes it: "640 KB", "18.4 MB", "1.2 GB", "15 GB". */
export function formatFileSize(bytes: number): string {
    const kilobytes = bytes / BYTES_PER_KILOBYTE;

    if (kilobytes < KILOBYTES_PER_MEGABYTE) {
        const size = new Intl.NumberFormat(i18n.locale, {
            maximumFractionDigits: 0,
        }).format(kilobytes);

        return t({ id: 'file.size.kilobytes', message: `${size} KB` });
    }

    const megabytes = kilobytes / KILOBYTES_PER_MEGABYTE;

    if (megabytes < MEGABYTES_PER_GIGABYTE) {
        const size = new Intl.NumberFormat(i18n.locale, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
        }).format(megabytes);

        return t({ id: 'file.size.megabytes', message: `${size} MB` });
    }

    const size = new Intl.NumberFormat(i18n.locale, {
        maximumFractionDigits: 1,
    }).format(megabytes / MEGABYTES_PER_GIGABYTE);

    return t({ id: 'file.size.gigabytes', message: `${size} GB` });
}
