const Cache = require('./cache')
const GlossaryTerm = require('./glossary-term')
const GoogleDoc = require('./google-doc').GoogleDoc
const GoogleDocField = require('./google-doc').GoogleDocField
const GoogleDriveAPI = require('./google-drive-api')
const GoogleDocsScraper = require('./google-docs-scraper')
const logger = require('./logger')('GDOCACC')
const NodeCache = require('node-cache')

/**
 * @typedef {import('./google-drive-api.js').LabelInfo} LabelInfo
 */

const COLLECTION_ID_GLOSSARY = '1LPF0XnNR_15G83KSeQpt5t6nNdlXBpiB'
const FIELD_VALUE_CATEGORY = 'DocpressCategory'
const LABEL_ID_METADATA = 'kxMI8IhBm5ofvGr2rX9Rtx74rMHeCbM3X9WRNNEbbFcb'
// const LABEL_ID_METADATA = 'wDRs8290NDtGXs6X3r4zY64jJrXmFuDvlXpSNNEbbFcb'
const TIME_TO_LIVE_SECONDS = 0

const Fields = {
  PERMALINK: 'Permalink'
}

const Collections = {
  BLOGS: '1O0cvX7K2jnTlualq5nkkid_Jum20USmW'
}

/**
 * @typedef {import('./render-manager').PageMetadata} PageMetadata
 * Facade to gather all data about a document
 */
class GoogleDocsManager {

  /**
   * 
   */
  constructor () {
    /** @private */
    this.scraper = new GoogleDocsScraper()

    this.articleCache = new NodeCache({
      deleteOnExpire: false,
      useClones: false
    })

    /** @private */
    this.glossaryCache = new NodeCache({
      deleteOnExpire: false,
      useClones: false
    })

    this.articleCache.addListener('expired', (key) => {
      this._refreshArticles()
    })

    this.glossaryCache.addListener('expired', (key) => {
      this._refreshGlossary()
    })

    this.localOnlyCache = new Cache()
  }

  /**
   * @returns {Promise<GoogleDoc[]>}
   */
  async fetchArticles (refresh) {
    let articles = this.articleCache.mget(this.articleCache.keys())
    
    if (!articles || Object.keys(articles).length === 0) {
      articles = await this._refreshArticles(refresh)
      // console.info('refreshing')
    }
    return Object.values(articles)
  }


  /**
   * @param {string} field
   * @param {string} value
   * @param {boolean} forceLatest
   * @returns {Promise<GoogleDoc | undefined>}
   */
  async fetchArticleByLabelField (field, value, forceLatest) {
    const articles = await this.fetchArticles(forceLatest)
    for (const article of articles) {
      // logger.info(`article: ${article.name} ${field}: ${article.fieldValueAsString(field)} ${article.status}`)
    }
    let article = articles.find(a => a.fieldValueAsString(field) === value)
    if (!article) {
      logger.info('no article found for: ' + value)
      return undefined
    }

    if (article && forceLatest) {
      console.info('Force reloading: ' + article.name)
      article = await this._fetchArticle(article.documentID)
    }
    return article
  }

  /**
   * @param {string} title
   * @param {boolean} [forceLatest]
   * @returns {Promise<GoogleDoc | undefined>}
   */
  async fetchArticleByTitle (title, forceLatest) {
    const articles = await this.fetchArticles()
    for (const article of articles) {
      console.info('article: ' + article.name + ' slug: ' + article.slug)
    }
    let article = articles.find(a => a.slug === title)
    if (!article) {
      return undefined
    }
    if (article && forceLatest) {
      console.info('Force reloading: ' + article.name)
      article = await this._fetchArticle(article?.documentID)
    }
    return article
  }

  /**
   *
   * @param {string} termID
   * @returns {Promise<GlossaryTerm | undefined>}
   */
  async fetchGlossaryTerm (termID) {
    const terms = await this.fetchGlossaryTerms()
    const term = terms.find(t => t.doc.documentID === termID)
    return term
  }

  /**
   * @returns {Promise<GlossaryTerm[]>}
   */
  async fetchGlossaryTerms () {
    const cachedGlossaries = this.glossaryCache.mget(this.glossaryCache.keys())
    if (!cachedGlossaries || Object.keys(cachedGlossaries).length === 0) {
      return this._refreshGlossary()
    }

    return Object.values(cachedGlossaries)
  }

  /**
   * @returns {Promise<GoogleDoc[]>}
   */
  async fetchHighlights () {
    const articles = await this.fetchArticles()
    const highlights = []
    for (const article of articles) {
      // console.info('highlight article: ' + article.html?.title + ' highlighted: ' + article.fieldValueAsString('Highlight'))
      if (article.fieldValueAsString('Highlight') === 'Yes') {
        highlights.push(article)
      }
    }

    return highlights
  }


  /**
   * @param {string} path
   * @returns {Promise<PageMetadata[]>}
   */
  async fetchRelated (path) {
    const related = await this._fetchRelatedArticleNames(path)
    
    /** @type {PageMetadata[]} */
    const relatedArticles = []
    for (const relatedTitle of related) {
      const metadata = await this._summarize(relatedTitle)
      // console.info('related ttiel meta: ' + JSON.stringify(metadata, null, 2))
      if (metadata) {
        relatedArticles.push(metadata)
      }
    }
    return relatedArticles
  }

  /**
   *
   * @param {string} documentID
   * @returns {Promise<GoogleDoc>}
   */
  async fetchRevisions (documentID) {
    // const docsAPI = new GoogleDocsAPI()
    // const document = await docsAPI.fetchDocument(documentID)

    const driveAPI = new GoogleDriveAPI()
    const revisions = await driveAPI.fetchRevisions(documentID)

    console.info('fetch revisions: ' + JSON.stringify(revisions, null, 2))
    // @ts-ignore
    const doc = new GoogleDoc(undefined)
    doc.addRevisions(revisions)
    return doc
  }

  /**
   * @returns {Promise<void>}
   */ 
  async resetCache () {
    await this.localOnlyCache.clear()
    this.articleCache.flushAll()
  }

  /**
   * @private
   * @param {GoogleDriveAPI} driveAPI
   * @param {GoogleDoc} doc
   * @param {import('googleapis').drive_v3.Schema$Label[]} fileLabels
   * @returns {Promise<void>}
   */
  async _associateLabels (driveAPI, doc, fileLabels) {
    for (const label of fileLabels) {
      if (!label.fields) {
        continue
      }
      // console.info('looking up label: ' + JSON.stringify(label, null, 2))
      // Lookup label info
      const labelInfo = await driveAPI.fetchLabelInfo(/** @type {string} */ (label.id))

      for (const key of Object.keys(label.fields)) {
        const field = label.fields[key]
        const fieldInfo = labelInfo.fields.find(f => f.id === field.id)
        if (!fieldInfo) {
          throw new Error('No field matching field ID: ' + field.id)
        }

        const fieldValue = new GoogleDocField(field, fieldInfo)
        doc.addField(fieldValue)
      }
    }
  }

  /**
   * @param {string} documentID
   * @returns {Promise<GoogleDoc | undefined>}
   */
  async _fetchArticle (documentID) {
    const driveAPI = new GoogleDriveAPI()

    /** @type {import('googleapis').drive_v3.Schema$File | undefined} */
    const file = await driveAPI.fetchFileByID(documentID, [LABEL_ID_METADATA])
    if (!file) {
      return undefined
    }
    // @ts-ignore
    const doc = new GoogleDoc(file)
    await this._fetchArticleData(doc)
    return doc
  }

  /**
   *
   * @param {GoogleDoc} doc
   * @returns {Promise<void>}
   */
  async _fetchArticleData (doc) {
    const driveAPI = new GoogleDriveAPI()

    const glossaries = await this.fetchGlossaryTerms()
    const fetched = await doc.fetchHTML(glossaries)
    if (!fetched) {
      console.info('unable to fetch article: ' + doc.name)
      return
    }

    await doc.addRevisions(await driveAPI.fetchRevisions(doc.documentID))

    if (doc.file.labelInfo?.labels) {
      await this._associateLabels(driveAPI, doc, doc.file.labelInfo?.labels)
    }
    this.articleCache.set(doc.documentID, doc, TIME_TO_LIVE_SECONDS)
  }

  /**
   * @param {string} path
   * @returns {Promise<string[]>}
   */
  async _fetchRelatedArticleNames (path) {
    const doc = await this.fetchArticleByLabelField(GoogleDocsManager.Fields.PERMALINK, path, false)
    if (!doc) {
      throw new Error('No document found for path: ' + path)
    }

    const related1 = doc.fieldValueAsString('Related Article 1')
    const related2 = doc.fieldValueAsString('Related Article 2')
    const related3 = doc.fieldValueAsString('Related Article 3')

    const relatedStrings = [related1, related2, related3].filter(r => r !== undefined)
    console.info('related articles: ' + relatedStrings)
    
    return relatedStrings
  }

  /**
   * @private
   * @returns {Promise<GoogleDoc[]>}
   */
  async _refreshArticles (refresh) {
    const articles = await this.localOnlyCache.get('articles.json', refresh)
    if (articles) {
      let transformedArticles = []
      for (const article of articles) {
        const transformedArticle = await GoogleDoc.fromJSON(article)
        transformedArticles.push(transformedArticle)
        this.articleCache.set(transformedArticle.documentID, transformedArticle, TIME_TO_LIVE_SECONDS)
      }
      return transformedArticles
    }

    // console.trace()
    const driveAPI = new GoogleDriveAPI()
    const folderIDs = Object.values(Collections)
    const files = await driveAPI.listFilesByFolders(folderIDs, [LABEL_ID_METADATA])

    const docs = []
    for (const file of files) {
      // console.info('found file: ' + JSON.stringify(file, null, 2))
      if (!file.labelInfo) {
        continue
      }
      const simpleFile = /** @type {import('./google-doc').GoogleFileInfo} */ (file)
      const doc = new GoogleDoc(simpleFile)
      await this._fetchArticleData(doc)
      docs.push(doc)
    }

    await this.localOnlyCache.set('articles.json' , docs)
    return docs
  }

  /**
   * @returns {Promise<GlossaryTerm[]>}
   */
  async _refreshGlossary () {
    const driveAPI = new GoogleDriveAPI()
    const files = await driveAPI.listFilesByFolders([COLLECTION_ID_GLOSSARY], [LABEL_ID_METADATA])
    const docs = []
    for (const file of files) {
      // @ts-ignore
      const doc = new GoogleDoc(file)
      if (file.labelInfo?.labels) {
        await this._associateLabels(driveAPI, doc, file.labelInfo?.labels)
      }
      docs.push(doc)
    }

    // Need to fetch the HTML associated with each doc
    const terms = []
    for (const doc of docs) {
      await doc.fetchHTML()
      const term = new GlossaryTerm(doc)
      terms.push(term)
      this.glossaryCache.set(doc.documentID, term)
    }

    return terms
  }

  /**
   * @private
   * @param {string} title
   * @returns {Promise<PageMetadata | undefined>}
   */
  async _summarize (title) {
    const doc = await this.fetchArticleByTitle(title)
    console.info('title found: ' + title + ' name: ' + doc?.name)
    return doc?.metadata
  }

}

GoogleDocsManager.Fields = Fields
module.exports = GoogleDocsManager
