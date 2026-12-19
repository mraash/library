import type { ComponentProps, ReactElement, ReactNode } from 'react';

import { classNames } from '../../../lib/class-names';
import { Wordmark } from '../../../ui/Wordmark';
import styles from './AuthScreen.module.css';

interface AuthScreenProps {
    /** Controls in the top right corner, apart from the column. */
    readonly corner?: ReactNode;
    readonly children: ReactNode;
}

/** Screen frame: one centred column under the wordmark. */
export function AuthScreen({
    corner,
    children,
}: AuthScreenProps): ReactElement {
    return (
        <main className={styles.screen}>
            {corner === undefined ? null : (
                <div className={styles.corner}>{corner}</div>
            )}
            <div className={styles.column}>
                <div className={styles.wordmark}>
                    <Wordmark />
                </div>
                {children}
            </div>
        </main>
    );
}

interface AuthPanelProps {
    /** The design centres the text on screens that only report an outcome. */
    readonly centered?: boolean;
    readonly onSubmit?: ComponentProps<'form'>['onSubmit'];
    readonly children: ReactNode;
}

/** The column of controls inside a screen, as a form when it has a submit. */
export function AuthPanel({
    centered = false,
    onSubmit,
    children,
}: AuthPanelProps): ReactElement {
    const className = classNames(
        styles.panel,
        centered && styles.panelCentered,
    );

    if (onSubmit === undefined) {
        return <div className={className}>{children}</div>;
    }

    return (
        <form className={className} noValidate onSubmit={onSubmit}>
            {children}
        </form>
    );
}

export function AuthHeading({
    children,
}: {
    readonly children: ReactNode;
}): ReactElement {
    return <h1 className={styles.heading}>{children}</h1>;
}

export function AuthText({
    muted = false,
    children,
}: {
    readonly muted?: boolean;
    readonly children: ReactNode;
}): ReactElement {
    return (
        <p className={classNames(styles.text, muted && styles.mutedText)}>
            {children}
        </p>
    );
}

export function AuthFormError({
    children,
}: {
    readonly children: ReactNode;
}): ReactElement {
    return (
        <span role="alert" className={styles.formError}>
            {children}
        </span>
    );
}
