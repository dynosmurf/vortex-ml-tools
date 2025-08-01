import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    proxy: {
      // Replace 192.168.1.100 with your actual computer IP address
      '/trpc': 'http://0.0.0.0:3000',
      '/upload': 'http://0.0.0.0:3000',
      '/download': 'http://0.0.0.0:3000',
      '/view': 'http://0.0.0.0:3000',
    },
  },
});
