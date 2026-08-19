const xml2js = require('xml2js')

/**
 * @typedef {import('./render-manager.js').PageMetadata} PageMetadata
 */
class Sitemap {

  /**
   * @param {PageMetadata[]} pages
   * @returns {string}
   */
  render (pages) {
    let xml = `<?xml version="1.0" encoding="UTF-8"?>
      <urlset
        xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9
            http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">`
    
    
    for (const page of pages) {
      if (!page.sitemap || page.status === 'DRAFT') {
        continue
      }

      const permalink = page.permalink
      const baseURL = process.env.BASE_URL
      console.info('baseURL: ' + baseURL)
      const url = `${baseURL}${permalink}`
      // <url>
      //   <loc>https://bespoken.ai/blog/introducing-bespoken-ai/</loc>
      //   <lastmod>2025-05-20T22:36:28+00:00</lastmod>
      //   <priority>0.80</priority>
      //   <changefreq>monthly</changefreq>
      // </url>
      const xmlObject = {
        changefreq: 'monthly',
        lastmod: page.date + 'T00:00:00+00:00',
        loc: url,
        priority: 0.80
      }
    
      const builder = new xml2js.Builder({
        headless: true,
        rootName: 'url'
      })  
      const xmlObjectString = builder.buildObject(xmlObject)
      xml += xmlObjectString
      //siteMapObjects.push(xmlObject)
    }

    
    xml += '\n</urlset>'
    console.info("xml: " + xml)
    return xml
  }
}

module.exports = Sitemap