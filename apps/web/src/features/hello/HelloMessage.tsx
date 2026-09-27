import { useQuery } from '@tanstack/react-query';
import type { ReactElement } from 'react';

import { fetchHelloMessage } from './hello.api';

export function HelloMessage(): ReactElement {
    const { data, error, isPending } = useQuery({
        queryKey: ['hello'],
        queryFn: fetchHelloMessage,
    });

    if (isPending) {
        return <span>Loading…</span>;
    }

    if (error !== null) {
        return <span>{error.message}</span>;
    }

    return <span>{data.text}</span>;
}
