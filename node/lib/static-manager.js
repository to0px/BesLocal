const logger = require('./logger')('STTCMGR')
const Path = require('path')
/**
 * @typedef {import('./render-manager').PageMetadata} PageMetadata
 * @typedef {import('./render-manager').Page} Page
 */
class StaticManager {
  constructor () {
    this.directories = ['/blog', '/case-study', '/pages']
    /** @private @type {import("./render-manager").PageMetadata[]} */
    this.metadata = []
  }

  allMetadata () {
    return this.metadata
  }

  /**
   * @returns {Promise<void>}
   */
  async initialize () {
    for (const directory of this.directories) {
      await this._loadDirectory(directory)
    }
  }

  /**
   * 
   * @param {string} urlPath 
   * @returns {PageMetadata | undefined}
   */
  fetchMetadata (urlPath) {
    if (!urlPath.endsWith('/')) {
      urlPath += '/'
    }

    for (const metadata of this.metadata) {
      if (metadata.permalink === urlPath) {
        return metadata
      }
    }
  }

  /**
   * 
   * @param {string} urlPath 
   * @returns {Promise<Page | undefined>}
   */
  async fetchPage (urlPath) {
    const metadata = this.fetchMetadata(urlPath)
    if (!metadata) {
      return undefined
    }
    // const filePath = Path.join(__dirname, '../../site', metadata.)

    if (!metadata.file_path) {
      throw new Error('There should not be static metadata without a file path: ' + urlPath)
    }

    const contents = await require('fs').promises.readFile(metadata.file_path, 'utf-8')
    const html = contents.split('---')[2]
    
    return {
      html,
      metadata,
    }
  }

  /**
   * @returns {Promise<void>}
   */
  async resetCache () {
    this.initialize()
  }

  /**
   * @private
   * @param {string} filePath
   * @returns {Promise<PageMetadata | undefined>}
   */
  async _deriveStaticMetaData (filePath) {
    const contents = await require('fs').promises.readFile(filePath, 'utf-8')
    const frontMatter = contents.split('---')[1]
    
    // logger.info('deriving file: ' + filePath + ' front: ' + frontMatter)
    if (!frontMatter) {
      return undefined
    }
    logger.info('file: ' + filePath + ' frontmatter: ' + frontMatter ? frontMatter.split('\n').join(' ') : frontMatter)
    const propertyArray = frontMatter.split('\n')
    /** @type {any} */
    const properties = {
      docType: 'STATIC',
      status: 'LIVE'
    }
    for (const property of propertyArray) {
      if (property.trim() === '') {
        continue
      }
      // logger.info('prop: ' + property)
      const propertyKey = property.split(':')[0].trim()
      let propertyValue = property.split(':').slice(1).join(':').trim()
      if (propertyValue.startsWith('"') || propertyValue.startsWith("'")) {
        propertyValue = propertyValue.substring(1, propertyValue.length - 1)
      }
      logger.info(`${filePath}: ${propertyKey}: ${propertyValue}`)
      properties[propertyKey] = propertyValue
      if (propertyKey === 'sitemap') {
        properties.sitemap = propertyValue === 'true'
      } 
    }

    if (properties.sitemap === undefined) {
      properties.sitemap = true
    }
    return properties
  }


  /**
   * @private
   * @param {string} directory
   * @returns {Promise<PageMetadata[]>}
   */
  async _loadDirectory (directory) {
    const path = Path.join(process.cwd(), '..', './site', directory)
    logger.info('loading pages from: ' + path)
    const metadataArray = []
    for (const file of require('fs').readdirSync(path)) {
      logger.info('found file: ' + file)
      const fullFile = Path.join(path, file)
      require('fs').readFileSync(fullFile)
      const metadata = await this._deriveStaticMetaData(fullFile)
      if (!metadata) {
        throw new Error('This should not happen - no metadata for page: ' + fullFile)
      }
      metadata.file_path = fullFile
      this.metadata.push(metadata)
      metadataArray.push(metadata)
    }
    return metadataArray
  }
}

module.exports = StaticManager