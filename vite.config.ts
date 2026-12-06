import { defineConfig } from 'vite';
import { lanPlugin } from './server/lan-server';

export default defineConfig({
  plugins: [lanPlugin()],
  server: {
    host: true,
  },
});
