import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// Entry point: mounts the React <App /> inside the <div id="root"> element in index.html
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
