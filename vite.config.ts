import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const BFF_PORT = process.env.BFF_PORT ?? '8787'
const WEB_PORT = Number(process.env.WEB_PORT ?? 5273)

export default defineConfig({
	plugins: [react(), tailwindcss()],
	resolve: {
		alias: {
			'@': fileURLToPath(new URL('./src', import.meta.url)),
		},
	},
	server: {
		port: WEB_PORT,
		strictPort: true,
		proxy: {
			'/api': {
				target: `http://localhost:${BFF_PORT}`,
				changeOrigin: true,
			},
		},
	},
})
