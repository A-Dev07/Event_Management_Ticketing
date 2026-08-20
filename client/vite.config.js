import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],

  resolve: {
    alias: {
      // Lets every import read `@/components/EventCard` instead of a chain
      // of ../../.. that breaks whenever a file moves.
      '@': path.resolve(import.meta.dirname, './src'),
    },
    // Guarantees a single React instance even if a transitive dependency
    // pulls its own. Two copies produce "Invalid hook call" at runtime.
    dedupe: ['react', 'react-dom'],
  },

  optimizeDeps: {
    /*
     * react-leaflet is only reachable through a lazy import, so Vite's initial
     * scan misses it and re-optimizes on first use. That mid-session reload
     * can leave react-leaflet holding a stale React instance, which surfaces
     * as "Invalid hook call ... Cannot read properties of null (useState)"
     * the first time an event page opens. Pre-bundling them avoids it.
     */
    include: ['react-leaflet', '@react-leaflet/core', 'leaflet'],
  },

  server: {
    port: 5173,
    // Required when running inside Docker — without this Vite binds to
    // 127.0.0.1 inside the container and the port mapping appears dead.
    host: true,
    proxy: {
      // Dev-only: lets the frontend call /api/... same-origin, so cookies
      // behave locally the way they will in production.
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },

  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        // Split the heavy, rarely-changing libraries out of the main bundle
        // so a code change doesn't force users to re-download Chart.js.
        // Framer Motion and the icon set are the two biggest offenders after
        // React itself — without splitting them the app chunk passes 500 KB.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
          icons: ['react-icons/fi'],
          charts: ['chart.js', 'react-chartjs-2'],
          stripe: ['@stripe/react-stripe-js', '@stripe/stripe-js'],
        },
      },
    },
  },
});
