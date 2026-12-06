import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '../../styles.css';
import '../../theme.css';
import { HandsHarness } from './HandsHarness';

document.body.style.overflow = 'auto';
createRoot(document.getElementById('root')!).render(<StrictMode><HandsHarness /></StrictMode>);
