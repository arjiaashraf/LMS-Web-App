import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { SEO, SITE_URL } from './src/site/seo-data.ts'

const COURSES_API = 'https://campus95-api.vercel.app/api/public/courses'

// Build ke baad: har public page ki apni HTML (sahi title ke sath), sitemap.xml aur robots.txt.
function seoFiles(): Plugin {
  let out = 'dist'
  return {
    name: 'campus95-seo',
    apply: 'build',
    configResolved(config) { out = config.build.outDir },
    async closeBundle() {
      const html = readFileSync(join(out, 'index.html'), 'utf8')
      for (const [path, page] of Object.entries(SEO)) {
        if (path === '/') continue
        const next = html
          .replace(/<title>[^<]*<\/title>/, `<title>${page.title}</title>`)
          .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g, `$1${page.description}`)
          .replace(/(<meta property="og:title" content=")[^"]*/, `$1${page.title}`)
          .replace(/(<meta property="og:url" content=")[^"]*/, `$1${SITE_URL}${path}`)
          .replace(/(<link rel="canonical" href=")[^"]*/, `$1${SITE_URL}${path}`)
        mkdirSync(join(out, path), { recursive: true })
        writeFileSync(join(out, path, 'index.html'), next)
      }

      const paths = Object.keys(SEO)
      try {
        const response = await fetch(COURSES_API, { signal: AbortSignal.timeout(8000) })
        const courses = (await response.json()) as { id: number }[]
        for (const course of courses) paths.push(`/our-courses/${Number(course.id)}`)
      } catch {
        this.warn('Courses load nahi hue, sitemap mein sirf main pages hain.')
      }
      writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`).join('\n')}\n</urlset>\n`)
      writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`)
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    seoFiles(),
  ],
})
