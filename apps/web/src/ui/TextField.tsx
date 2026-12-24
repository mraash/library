import { type ComponentPropsWithRef, type ReactElement, useId } from 'react';

import { Field } from './Field';
import { TextInput } from './TextInput';

interface TextFieldProps extends ComponentPropsWithRef<'input'> {
    readonly label: string;
    readonly hint?: string | undefined;
    readonly error?: string | undefined;
}

export function TextField({
    label,
    hint,
    error,
    id,
    ...rest
}: TextFieldProps): ReactElement {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    return (
        <Field id={inputId} label={label} hint={hint} error={error}>
            <TextInput id={inputId} invalid={error !== undefined} {...rest} />
        </Field>
    );
}
