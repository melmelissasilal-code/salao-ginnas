import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CaixaApp } from './CaixaApp';
import './caixa.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CaixaApp />
  </StrictMode>
);
