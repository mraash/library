import './styles/tokens.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/App';
import { Providers } from './app/providers';
import { sessionStore } from './features/auth/session.store';

const rootElement = document.getElementById('root');

if (rootElement === null) {
    throw new Error('Root element #root was not found');
}

void sessionStore.restore();

createRoot(rootElement).render(
    <StrictMode>
        <Providers>
            <App />
        </Providers>
    </StrictMode>,
);
