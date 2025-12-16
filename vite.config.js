import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import postcss from 'rollup-plugin-postcss';

import fs from 'fs';
import path from 'path';

function copyAfterBuild() {
  return {
    name: 'copy-after-build',
    closeBundle: async () => {
      const src = path.resolve(process.cwd(), 'dist', 'ReactWallet.js');
      const dest = path.resolve(process.cwd(), '..', 'ReactWallet.js');
      try {
        await fs.copyFile(src, dest);
        console.log(`Copied ${src} → ${dest}`);
      } catch (err) {
        console.error('Failed to copy ReactWallet.js:', err);
      }
    },
  };
}

export default defineConfig({
  define: {
    'process.env.NODE_ENV': JSON.stringify('production')
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    https: {
      key: fs.readFileSync('./192.168.1.17-key.pem'),
      cert: fs.readFileSync('./192.168.1.17.pem'),
    },
  },
  build: {
    minify: false,
    // sourcemap: false,
    // minify: 'terser',
    // terserOptions: {
    //   compress: {
    //     drop_console: true,
    //     drop_debugger: true,
    //   },
    //   mangle: true,
    //   format: {
    //     comments: false,
    //   },
    // },
    lib: {
      entry: 'src/main.jsx',
      name: 'ReactWallet',
      fileName: 'ReactWallet',
      formats: ['es'],
    },
    rollupOptions: {
      plugins: [
        postcss({
          inject: true,
          extract: false,
        }),
      ],
      output: {
        inlineDynamicImports: true,
      },
    },
    cssCodeSplit: false,
  },
  plugins: [react(), copyAfterBuild()],
});
