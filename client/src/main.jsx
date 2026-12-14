import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { AdminContactProvider } from './context/AdminContact';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AdminContactProvider>
      <App />
    </AdminContactProvider>
  </React.StrictMode>
);
