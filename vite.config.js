import { defineConfig } from 'vite';
export default defineConfig({
 base:'./',
 build: {
  chunkSizeWarningLimit: 700,
  rollupOptions: {
   output: {
    manualChunks: {
     math: ['katex'],
     react: ['react','react-dom/client'],
     course: ['./src/course/index.js'],
     illustrations: ['./src/course/illustrations.json']
    }
   }
  }
 },
 server: { strictPort: true }
});
