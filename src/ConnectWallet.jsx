import { useCallback, useEffect, useRef, useState } from 'react';
import { useModalStatus, usePrivy, useSignMessage } from '@privy-io/react-auth';

const privyKeys = [
  'privy:auth',
  'privy:embedded-wallet',
  'privy:linking',
  'privy:webview:session',
  'privy:wc:session',
  'privy:client',
  'privy:crypto',
  'privy:shared',
  'privy:iframe',
  'privy_user_id',
  'privy_session',
  'privy_refresh_token',
  'privy_auth_token',
];

async function waitFor(fn, { attempts = 1000, interval = 10 } = {}) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = fn();
      if (res) {
        return res;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, interval));
  }
  return null;
}

export async function selectWallet({ walletType, attempts = 1000, interval = 10 } = {}) {
  console.log('walletType', walletType);
  if (!walletType) {
    return;
  }

  const methodButton = await waitFor(() => document.querySelector('button.login-method-button'), {
    attempts,
    interval,
  });
  console.log('methodButton', methodButton);
  if (!methodButton) {
    throw new Error('Button with class `login-method-button` not found');
  }
  methodButton.click();

  const searchInput = await waitFor(() => document.querySelector('input.login-method-button'), {
    attempts,
    interval,
  });
  console.log('searchInput', searchInput);
  if (!searchInput) {
    throw new Error('Input with class `login-method-button` not found');
  }

  function setNativeValue(el, value) {
    const valueSetter =
      Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value')?.set ||
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    if (valueSetter) {
      valueSetter.call(el, value);
    } else {
      el.value = value;
    }
  }

  searchInput.focus();
  setNativeValue(searchInput, walletType);

  ['keydown', 'keypress', 'keyup'].forEach((type) => {
    searchInput.dispatchEvent(new KeyboardEvent(type, { bubbles: true, cancelable: true }));
  });
  searchInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  searchInput.dispatchEvent(new Event('change', { bubbles: true, composed: true }));

  const finalButtons = await waitFor(
    () => {
      const all = Array.from(document.querySelectorAll('button'));
      const matches = all.filter((b) =>
        Array.from(b.classList).some((c) => c.startsWith('Button-sc-')),
      );
      return matches.length === 1 ? matches : null;
    },
    { attempts, interval },
  );
  console.log('finalButtons', finalButtons);

  if (!finalButtons) {
    throw new Error('No buttons matching `Button-sc-*` found');
  }
  if (finalButtons.length !== 1) {
    throw new Error(`Expected a single \`Button-sc-*\` button, found ${finalButtons.length}`);
  }

  finalButtons[0].click();
}

export default function ConnectWallet() {
  const { login, logout, user, ready, onWalletConnected } = usePrivy();
  const { isOpen } = useModalStatus();
  const { signMessage } = useSignMessage();
  const [loginCalled, setLoginCalled] = useState(false);
  const [isStarted, setIsStarted] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const pendingRef = useRef(null);

  console.log('rendering connect wallet');

  useEffect(() => {
    if (!isOpen && ((isStarted && isFinished) || !isStarted)) {
      if (window.walletConnectData?.onClose) {
        window.walletConnectData.onClose();
        setIsStarted(false);
        setIsFinished(false);
      }
    }
  }, [isOpen, isStarted, isFinished]);

  const clearData = useCallback(async () => {
    try {
      await logout();
    } catch (err) {
      console.error('Failed to logout from Privy', err);
    }
    try {
      for (const key of privyKeys) {
        Object.keys(localStorage).forEach((storageKey) => {
          if (storageKey.startsWith(key)) {
            localStorage.removeItem(storageKey);
          }
        });
      }
    } catch (err) {
      console.error('Failed to clear Privy storage', err);
    }
    window.connectCalled = false;
    pendingRef.current = null;
    setLoginCalled(false);
  }, [logout]);

  useEffect(() => {
    if (ready && window.walletConnectData) {
      window.walletConnectData.login = () => {
        return new Promise(async (resolve, reject) => {
          console.log('clear data', 0);
          await clearData();
          pendingRef.current = { resolve, reject };
          try {
            console.log('\n\n\n\n started login');
            await login();
            selectWallet({ walletType: window.walletConnectData.walletType }).catch((err) =>
              console.log('Failed to select wallet', err),
            );
            setLoginCalled(true);
            console.log('finished login');
          } catch (err) {
            console.error('Failed to connect', err);
            if (pendingRef.current) {
              pendingRef.current.reject(err);
              pendingRef.current = null;
            }
            reject(err);
            console.log('clear data', 1);
            await clearData();
          }
        });
      };
    }
  }, [ready, login]);

  useEffect(() => {
    console.log('\n\n\n user?.wallet', user?.wallet?.address);
    const pending = pendingRef.current;
    const address = user?.wallet?.address;
    if (!ready || !pending || !address || !loginCalled || window.connectCalled) {
      return;
    }
    if (!window.walletConnectData || typeof window.walletConnectData.getNonce !== 'function') {
      pending.reject(new Error('walletConnectData not initialized'));
      pendingRef.current = null;
      return;
    }
    (async () => {
      if (user?.wallet?.address && !window.connectCalled) {
        window.connectCalled = true;
        try {
          setIsStarted(true);
          console.log('connecting nonce');
          const message = await window.walletConnectData.getNonce(address);
          console.log(2, message);
          // console.log(2, wallets);
          const { signature } = await signMessage({ message }, { address });
          // const provider = await user.wallet.getEthereumProvider();
          console.log(3, signature);
          // const signer = provider.getSigner();
          // console.log(4);
          // const signature = await signer.signMessage(message);
          // console.log(5);
          await window.walletConnectData.verifySignature(address, signature);
          console.log(6);
          console.log('resolve', pending.resolve);
          pending.resolve();
        } catch (err) {
          console.error('Failed to sign', err);
          pending.reject(err);
        } finally {
          console.log('clear data', 2);
          await clearData();
          setIsFinished(true);
        }
      }
    })();
  }, [user?.wallet?.address, signMessage, loginCalled]);

  return <span></span>;
}
