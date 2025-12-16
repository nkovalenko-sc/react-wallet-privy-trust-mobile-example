import { usePrivy } from '@privy-io/react-auth';
import ConnectWallet from './ConnectWallet.jsx';


function App() {
    const { ready } = usePrivy();
    if (!ready) {
        return null;
    }
    console.log('rendering app');
    return (<ConnectWallet />);
}

export default App;
