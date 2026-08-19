const _ = require('lodash')
const axios = require('axios')
const fs = require('fs')
const GoogleDocsManager = require('./google-docs-manager')
const logger = require('./logger')('RNDRMGR')
const moment = require('moment')
const nunjucks = require('nunjucks')
const Path = require('path')
const Sitemap = require('./sitemap')
const StaticManager = require('./static-manager')
const Util = require('./util')
const yaml = require('js-yaml')

const VERSION = JSON.parse(require('fs').readFileSync('../package.json', 'utf-8')).version
const GENERIC_DESCRIPTION = 'Learn about the entire Conversational AI lifecycle, from planning to design through to development and ongoing monitoring'

/**
 * @typedef {import('./google-doc').DocStatus} DocStatus
 * 
 * @typedef { 'GOOGLE' | 'STATIC' } DocType 
 * @typedef RenderOptions
 * @property {boolean} bodyOnly
 * @property {boolean} preview
 * 
 * @typedef Page
 * @property {PageMetadata} metadata
 * @property {string} html
 * 
 * @typedef PageMetadata
 * @property {string} author
 * @property {string} cardURL
 * @property {string} date
 * @property {DocType} docType
 * @property {string} [file_path]
 * @property {string} layout
 * @property {string} permalink
 * @property {boolean} sitemap
 * @property {DocStatus} status
 * @property {string} summary
 * @property {string} [summary_seo]
 * @property {string} [tags]
 * @property {string} title
 */
class RenderManager {
  constructor () {
    const nunjucksHome = Path.join(__dirname, '../../site')
    // const includesPath = Path.join(__dirname, '../../');

    // // Create a FileSystemLoader to load templates from the specified path
    // const loader = new nunjucks.FileSystemLoader(viewsPath, {
    //     watch: true, // Reload templates when changes are detected (useful in development)
    //     noCache: true // Disable caching of templates (useful in development)
    // });

    // Create the Nunjucks environment
    //const env = new nunjucks.Environment(loader);
    this.nunjucksEnvironment = nunjucks.configure(nunjucksHome, {
      //express: this.app,
      noCache: true
    })
    this.staticManager = new StaticManager()
    this.googleDocsManager = new GoogleDocsManager()
    // this.navigationData = this._navigation()
  }

  async initialize () {
    await this.staticManager.initialize()
  }

  /**
   * @returns {Promise<PageMetadata[]>}
   */
  async allDocs () {
    const metadataArray = []
    // Gets all documents from static and google docs
    const googleDocs = await this.googleDocsManager.fetchArticles()
    for (const doc of googleDocs) {
      let metadata
      try {
        metadata = doc.metadata
      } catch (e) {
        logger.error('Ignoring doc: ' + doc.name + ' with error: ' + e.toString())
      }

      if (metadata) {
        metadataArray.push(doc.metadata)
      }
    }
    
    const staticMetadata = this.staticManager.allMetadata()
    staticMetadata.forEach(m => {
      if (metadataArray.some(e => e.permalink === m.permalink)) {
        return
      }
      metadataArray.push(m)
    })
    return metadataArray
  }

  /**
   * 
   * @param {string} path 
   * @returns {Promise<PageMetadata[]>}
   */
  fetchRelated (path) {
    return this.googleDocsManager.fetchRelated(path)   
  }

  /**
   * 
   * @param {string} urlPath 
   * @returns {Promise<boolean>}
   */
  async googleDocExists (urlPath) {
    logger.time('Render-GoogleDocExists-' + urlPath)
    const article = await this.googleDocsManager.fetchArticleByLabelField(GoogleDocsManager.Fields.PERMALINK, urlPath, false)
    logger.timeEnd('Render-GoogleDocExists-' + urlPath, 1)
    return article !== undefined
  }
  

  /**
   *
   * @param {string} urlPath
   * @param {RenderOptions} renderOptions
   * @param {import('express').Request} request
   * @param {any} response
   * @returns {Promise<void>}
   */
  async renderGoogleDoc (urlPath, renderOptions, request, response) {
    const forceLatestQuery = request.query.refresh
    const forceLatest = forceLatestQuery === 'true'

    logger.time('fetcharticle-' + urlPath)
    let document = await this.googleDocsManager.fetchArticleByLabelField(GoogleDocsManager.Fields.PERMALINK, urlPath, forceLatest)
    logger.timeEnd('fetcharticle-' + urlPath, 1)
    if (!document) {
      response.status(404).send('Document: ' + urlPath + ' not found.')
      return
    }

    const metadata = document.metadata
    // console.info('document: ' + document.name + ' document.html: ' + document.html.body)
    if (!document.html?.body) {
      throw new Error('No content for document: ' + urlPath)
    }

    // Always reload documents in draft status
    logger.info('loading: ' + urlPath + ' forcelatest: ' + forceLatest + ' metadata: ' + metadata.status)
    if (metadata.status === 'DRAFT' && !forceLatest) {
      document = await this.googleDocsManager.fetchArticleByLabelField(GoogleDocsManager.Fields.PERMALINK, urlPath, true)
      if (!document || !document.html || !document.html.body) {
        response.status(404).send('Document: ' + urlPath + ' not found on reload. Very strange.')
        return
      }
    }
    const content = document.html.style + document.html.body
    // logger.info('html: ' + content)
    await this._renderContent(content, metadata, renderOptions, response)
  }


  /**
   * @param {any} request
   * @param {any} response
   * @returns {Promise<void>}
   */
  async renderHome (request, response) {
    const preview = request.query.preview === 'true' || process.env.PREVIEW === 'true'
    await this.renderPage('/', { bodyOnly: false, preview }, request, response)
    // const highlights = await this._highlights()
  }

  /**
   * @param {string} urlPath
   * @param {RenderOptions} renderOptions
   * @param {any} request
   * @param {any} response
   * @returns {Promise<boolean>}
   */
  async renderPage (urlPath, renderOptions, request, response) {
    // We prioritize dynamic content
    if (await this.googleDocExists(urlPath)) {
      await this.renderGoogleDoc(urlPath, renderOptions, request, response)
      return true
    }

    const page = await this.staticManager.fetchPage(urlPath)
    if (page) {
      logger.info('getting static content for urlpath: ' + urlPath + ' as: ' + page.metadata.file_path)
      await this._renderContent(page.html, page.metadata, renderOptions, response)
      return true
    }
    // const highlights = await this._highlights()
    return false
  }

  /**
   * @returns {Promise<void>}
   */
  async resetCache () {
    this.googleDocsManager.resetCache()
    await this.staticManager.resetCache()
  }

  /**
   * @returns {Promise<string>}
   */
  async siteMap () {
    const docs = await this.allDocs()
    return new Sitemap().render(docs)
  }

  /**
   * 
   * @param {string} pageName 
   * @returns {Promise<boolean>}
   */
  async staticPageExists (pageName) {
    const filePath = Path.join(__dirname, '../../site', pageName)
    const result = await Util.fileExists(filePath)  
    logger.info('looking for: ' + filePath + ' found: ' + result)
    return result
  }

  /**
   * @private
   * @param {boolean} preview
   * @returns {Promise<Object<string, PageMetadata[]>>}
   */
  async _collections (preview) {
    /** @type {Object<string, PageMetadata[]>} */
    const collections = {}
    const docs = await this.allDocs()

    for (const doc of docs) {
      if (!doc.tags) {
        continue
      }

      if (!preview) {
        // logger.info('not preview')
        if (doc.status === 'DRAFT') {
          logger.info('Preview is false - skipping draft doc: ' + doc.title)
          continue
        }
      }
      const tags = doc.tags.split(',').map(s => s.trim())
      for (const tag of tags) {
        let collection = collections[tag]
        if (!collection) {
          collection = []
          collections[tag] = collection
        }
        collection.push(doc)
      }
    }

    Object.values(collections).forEach((collection) => {
      collection.sort((a1, a2) => a2.date.localeCompare(a1.date))
    })
    return collections
  }

  /**
   * @private
   * @param {string} html 
   * @param {PageMetadata} metadata 
   * @param {RenderOptions} renderOptions
   * @param {any} response
   * @returns {Promise<void>}
   */
  async _renderContent (html, metadata, renderOptions, response) {
    logger.time('render-' + metadata.permalink)
    // logger.info("rendering content: " + metadata.title + ' preview: ' + renderOptions.preview)
    const layout = metadata.layout    

    // logger.info('metadata: ' + JSON.stringify(metadata, null, 2))

    const collections = await this._collections(renderOptions.preview)
    const context = {
      collections: collections,
      version: VERSION
    }

    for (const key of Object.keys(metadata)) {
      const value = metadata[key]
      context[key] = value
      // logger.info("injecting: " + key + ' value: ' + value)
    }

    if (!context.canonical) {
      context.canonical = 'https://bespoken.ai' + context.permalink
    }
    
    // First we render the page content
    const pageHTML = this.nunjucksEnvironment.renderString(html, context)
    if (renderOptions.bodyOnly) {
      response.contentType('text/html').send(pageHTML) 
      logger.timeEnd('render-' + metadata.permalink)
    
      return
    }
    const layoutTemplate = this.nunjucksEnvironment.getTemplate(`./includes/${layout}.html`, true)
    //const template = new Template()
    //const htmlString = this.nunjucksEnvironment.renderString(html, properties)
    // Then we render the generated page content into the layout
    let htmlString = layoutTemplate.render({
      ...context,
      content: pageHTML
    })
    // Match: https://drive.google.com/file/d/10uX7k0rtD3We-JH1KL8vbUxqKaSpzcYp/view?usp=drive_link
    const googleDriveImages = htmlString.matchAll(/https:\/\/drive.google.com\/file\/d\/(.*)\/view\?usp=drive_link/g)
    for (const image of googleDriveImages) {
      const id = image[1]
      const localFilePath = `../site/static/google/${id}.png`
      const existingImage = await Util.fileExists(localFilePath)
      if (!existingImage) {
        logger.info('downloading file: https://drive.google.com/file/d/' + image[1] + '/view')
        const imageResponse = await axios.get(`https://drive.usercontent.google.com/download?id=${id}`, {
          responseType: 'arraybuffer'
        })

        logger.info(`downloading url is: https://drive.usercontent.google.com/download?id=${id}`)
        await require('fs').promises.writeFile(localFilePath, imageResponse.data)
      }
      htmlString = htmlString.split(`https://drive.google.com/file/d/${id}/view?usp=drive_link`).join(`/static/google/${id}.png`)
    }
    
    // We use cloudfront to speed up image delivery
    // Replace all references to images with the cloudfront URL
    const regex = new RegExp("/static/image/(.*)", 'g')
    let finalHTML = htmlString
    if (process.env.CDN_ENABLED === undefined || process.env.CDN_ENABLED === 'false') {
      finalHTML = htmlString.replaceAll(regex, 'https://cache.bespoken.ai/static/image/$1')
    }
    
    response.contentType('text/html').send(finalHTML)
    logger.timeEnd('render-' + metadata.permalink, 1)
    
  }

}

/**
 * @typedef ArticleSummary
 * @property {moment.Moment} createdTimestamp
 * @property {string} [description]
 * @property {string} [thumbnail]
 * @property {string} [title]
 * @property {string} url
 */
module.exports = RenderManager
