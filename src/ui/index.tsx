import React from 'react';
import { createRoot } from 'react-dom/client';
import './panel.css';
import { App } from './App';

const container = document.getElementById('ui-root');
if (container) {
  createRoot(container).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
