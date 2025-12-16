import { createRoot } from 'react-dom/client';
import { PrivyProvider } from '@privy-io/react-auth';
import App from './App.jsx';

const container = document.getElementById('root');

console.log('container', container);
if (!container) {
  throw new Error('No element with id="root" found');
}

const root = createRoot(container);

console.log('rendering main');

root.render(
  <PrivyProvider
    appId="123"
    clientId="client-123"
    config={{
      appearance: {
        theme: 'dark',
        // walletList: ['wallet_connect'],
      },
      loginMethods: ['wallet'],
      embeddedWallets: { createOnLogin: false },
    }}
  >
    <App />
  </PrivyProvider>
);
