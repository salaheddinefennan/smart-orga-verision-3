import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {registerSmartOrgaServiceWorker} from './pwa/registerSW.ts';

createRoot(document.getElementById('root')!).render(<App />);
registerSmartOrgaServiceWorker();
