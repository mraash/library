import { useLingui } from '@lingui/react/macro';
import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react';

import { classNames } from '../lib/class-names';
import { Button } from '../ui/Button';
import type { ButtonVariant } from '../ui/button-look';
import type { IconName } from '../ui/Icon';
import responsiveStyles from '../ui/Responsive.module.css';
import { useNavigationDrawer } from './navigation-drawer.context';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
    /** Top-level pages open the navigation drawer from here on a phone. */
    readonly withMenu?: boolean;
    readonly children: ReactNode;
}

/** The bar along the top of a page: its title on the left, actions after. */
export function PageHeader({
    withMenu = false,
    children,
}: PageHeaderProps): ReactElement {
    return (
        <header className={styles.header}>
            {withMenu ? <MenuButton /> : null}
            {children}
        </header>
    );
}

export function PageTitle({
    className,
    children,
}: {
    readonly className?: string | undefined;
    readonly children: ReactNode;
}): ReactElement {
    return <h1 className={classNames(styles.title, className)}>{children}</h1>;
}

/** Pushes whatever follows it to the right end of the header. */
export function PageHeaderSpacer(): ReactElement {
    return <span className={styles.spacer} />;
}

interface HeaderIconButtonProps extends Omit<
    ComponentPropsWithRef<'button'>,
    'children'
> {
    readonly icon: IconName;
    readonly label: string;
    readonly variant?: ButtonVariant;
    /** The feature behind it does not exist yet: drawn as designed, inert. */
    readonly unavailable?: boolean;
}

/** An icon-only header action, sized for touch. */
export function HeaderIconButton({
    icon,
    label,
    variant = 'ghost',
    unavailable = false,
    ...rest
}: HeaderIconButtonProps): ReactElement {
    return (
        <Button
            variant={variant}
            iconOnly
            leadingIcon={icon}
            aria-label={label}
            title={label}
            className={styles.touch}
            unavailable={unavailable}
            {...rest}
        />
    );
}

interface HeaderActionButtonProps {
    readonly icon: IconName;
    readonly label: string;
    readonly disabled?: boolean;
    /** The feature behind it does not exist yet: drawn as designed, inert. */
    readonly unavailable?: boolean;
    readonly onClick?: () => void;
}

/** A header action with its label beside the icon; on a phone, icon-only. */
export function HeaderActionButton({
    icon,
    label,
    disabled = false,
    unavailable = false,
    onClick,
}: HeaderActionButtonProps): ReactElement {
    return (
        <>
            <span className={responsiveStyles.desktopOnly}>
                <Button
                    variant="secondary"
                    leadingIcon={icon}
                    disabled={disabled}
                    unavailable={unavailable}
                    onClick={onClick}
                >
                    {label}
                </Button>
            </span>
            <span className={responsiveStyles.mobileOnly}>
                <HeaderIconButton
                    icon={icon}
                    label={label}
                    disabled={disabled}
                    unavailable={unavailable}
                    onClick={onClick}
                />
            </span>
        </>
    );
}

function MenuButton(): ReactElement {
    const drawer = useNavigationDrawer();
    const { t } = useLingui();

    return (
        <span className={responsiveStyles.mobileOnly}>
            <HeaderIconButton
                icon="menu"
                label={t({ id: 'nav.open', message: 'Open navigation' })}
                onClick={drawer.open}
            />
        </span>
    );
}
