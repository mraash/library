import { useLingui } from '@lingui/react/macro';
import type { ReactElement } from 'react';

import {
    LOCALE_ABBREVIATIONS,
    LOCALE_NAMES,
    LOCALES,
    localeSchema,
    SOURCE_LOCALE,
} from '../../../lib/locale';
import { Select } from '../../../ui/Select';
import { useSettings } from '../settings.context';

/**
 * The languages alphabetically by their own names: Latin script first, then
 * Cyrillic. The order is the same whichever language is active.
 */
const SORTED_LOCALES = [...LOCALES].sort((left, right) =>
    LOCALE_NAMES[left].localeCompare(LOCALE_NAMES[right], SOURCE_LOCALE),
);

interface LanguageSelectProps {
    /** Shows "LV" in place of "Latviešu". */
    readonly abbreviated?: boolean;
    readonly className?: string | undefined;
}

/** Switches the interface language at once and keeps it on this device. */
export function LanguageSelect({
    abbreviated = false,
    className,
}: LanguageSelectProps): ReactElement {
    const { t } = useLingui();
    const { locale, setLocale } = useSettings();
    const labels = abbreviated ? LOCALE_ABBREVIATIONS : LOCALE_NAMES;

    return (
        <Select
            aria-label={t({ id: 'common.language', message: 'Language' })}
            className={className}
            value={locale}
            onChange={(event) => {
                void setLocale(localeSchema.parse(event.target.value));
            }}
        >
            {SORTED_LOCALES.map((value) => (
                <option key={value} value={value} lang={value}>
                    {labels[value]}
                </option>
            ))}
        </Select>
    );
}
