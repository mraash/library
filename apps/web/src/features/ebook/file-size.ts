import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';

const BYTES_PER_KILOBYTE = 1024;

/** A file size as the design writes it: "640 KB", "18.4 MB". */
export function formatFileSize(bytes: number): string {
    const kilobytes = bytes / BYTES_PER_KILOBYTE;

    if (kilobytes < BYTES_PER_KILOBYTE) {
        const size = new Intl.NumberFormat(i18n.locale, {
            maximumFractionDigits: 0,
        }).format(kilobytes);

        return t({ id: 'file.size.kilobytes', message: `${size} KB` });
    }

    const size = new Intl.NumberFormat(i18n.locale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
    }).format(kilobytes / BYTES_PER_KILOBYTE);

    return t({ id: 'file.size.megabytes', message: `${size} MB` });
}
