import { existsSync } from 'node:fs'
import { defineConfig } from 'vite'
import { person } from './src/content'
import { body, head } from './src/render'

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 700 },
  plugins: [{
    name: 'static-content',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => {
        const resume = existsSync(`public/${person.resume}`)
        return html.replace('<!--head-->', () => head()).replace('<!--body-->', () => body(resume))
      },
    },
  }],
})
