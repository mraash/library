import { type HelloMessage, helloMessageSchema } from '@coorpus/rest-contract';

import { apiRequest } from '../../lib/api';

export function fetchHelloMessage(): Promise<HelloMessage> {
    return apiRequest('/hello', helloMessageSchema);
}
