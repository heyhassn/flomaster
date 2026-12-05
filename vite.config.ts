import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// One self-contained dist/index.html that works offline (open it from disk).
export default defineConfig({ plugins: [viteSingleFile()], build: { target: 'es2022', assetsInlineLimit: 1e8, cssCodeSplit: false } });
