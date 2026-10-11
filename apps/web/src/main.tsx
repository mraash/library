import './styles/tokens.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/App';
import { Providers } from './app/providers';
import { sessionStore } from './features/auth/session.store';
import { readStoredLocale } from './features/settings/settings.storage';
import { activateLocale } from './lib/i18n';
import { configureValidationMessages } from './lib/validation';

const rootElement = document.getElementById('root');

if (rootElement === null) {
    throw new Error('Root element #root was not found');
}

configureValidationMessages();
void sessionStore.restore();

const initialLocale = readStoredLocale();

// The catalog is loaded before the first render, so no text shows untranslated.
await activateLocale(initialLocale);

createRoot(rootElement).render(
    <StrictMode>
        <Providers initialLocale={initialLocale}>
            <App />
        </Providers>
    </StrictMode>,
);
