import { useLingui } from '@lingui/react/macro';
import {
    type ComponentPropsWithRef,
    type ReactElement,
    useId,
    useState,
} from 'react';

import { classNames } from '../lib/class-names';
import { Field } from './Field';
import styles from './Field.module.css';
import { Icon } from './Icon';

interface PasswordFieldProps extends Omit<
    ComponentPropsWithRef<'input'>,
    'type'
> {
    readonly label: string;
    readonly hint?: string | undefined;
    readonly error?: string | undefined;
}

export function PasswordField({
    label,
    hint,
    error,
    id,
    ...rest
}: PasswordFieldProps): ReactElement {
    const { t } = useLingui();
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const [revealed, setRevealed] = useState(false);

    return (
        <Field id={inputId} label={label} hint={hint} error={error}>
            <div
                className={classNames(
                    styles.control,
                    styles.controlWithAction,
                    error !== undefined && styles.controlInvalid,
                )}
            >
                <input
                    id={inputId}
                    type={revealed ? 'text' : 'password'}
                    aria-invalid={error !== undefined}
                    className={styles.bareInput}
                    {...rest}
                />
                <button
                    type="button"
                    className={styles.reveal}
                    aria-label={
                        revealed
                            ? t({
                                  id: 'password.hide',
                                  message: 'Hide password',
                              })
                            : t({
                                  id: 'password.show',
                                  message: 'Show password',
                              })
                    }
                    onClick={() => {
                        setRevealed((current) => !current);
                    }}
                >
                    <Icon name={revealed ? 'visibility_off' : 'visibility'} />
                </button>
            </div>
        </Field>
    );
}
