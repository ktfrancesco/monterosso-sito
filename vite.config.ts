import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' = indirizzi relativi: funziona su GitHub Pages (sotto /nome-repo/), su un dominio proprio e su qualunque hosting statico.
export default defineConfig({ base: './', plugins: [react()] })
