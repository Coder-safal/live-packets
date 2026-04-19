const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('snifferConfig', {
  backendUrl: process.env.SNIFFER_BACKEND || 'http://127.0.0.1:4000',
});
