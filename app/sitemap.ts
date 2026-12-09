import { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://www.sovira.com.ng'

  // Define static routes
  const routes = [
    '',
    '/pricing',
    '/pc-doctor',
    '/about',
    '/careers',
    '/changelog',
    '/privacy-policy',
    '/terms',
    '/seo-tools',
    '/youtube-seo-tools',
    '/content-creation-tools',
    '/ai-search-optimization',
    '/ai-humanizer',
    '/technical-seo',
    '/llms.txt',
    '/features/data-analyzer',
    '/features/ai-tutor',
    '/features/ai-detector',
    '/features/ai-image-video-studio',
    '/features/site-audit',
    '/features/rank-tracker',
    '/features/humanizer',
    '/features/content-ai'
  ]

  const sitemapEntries = routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date().toISOString(),
    changeFrequency: route === '' ? 'daily' : 'weekly' as any,
    priority: route === '' ? 1.0 : (route.includes('tools') ? 0.9 : 0.8),
  }))

  return sitemapEntries
}
