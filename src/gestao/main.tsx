import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GestaoApp } from './GestaoApp';
import '../caixa/caixa.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GestaoApp />
  </StrictMode>
);
