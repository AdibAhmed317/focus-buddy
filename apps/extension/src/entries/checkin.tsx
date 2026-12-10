import { createRoot } from 'react-dom/client';
import { CheckInApp } from '../features/checkin/CheckInApp';
import '../index.css';
import '../styles/base.css';

createRoot(document.getElementById('root')!).render(<CheckInApp />);
