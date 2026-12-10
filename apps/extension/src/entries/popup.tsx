import { createRoot } from 'react-dom/client';
import { PopupApp } from '../features/popup/PopupApp';
import '../index.css';
import '../styles/base.css';

createRoot(document.getElementById('root')!).render(<PopupApp />);
