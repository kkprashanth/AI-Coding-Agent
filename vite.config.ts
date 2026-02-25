import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    base: './', // Use relative paths for Electron
    build: {
        outDir: 'dist',
        emptyOutDir: false // Prevent clearing dist where our CLI currently compiles if we overlap
    },
    server: {
        port: 5173,
        strictPort: true
    }
});
