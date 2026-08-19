const _ = require('lodash')
const AuthorManager = require('./author-manager')
const axios = require('./axios-wrapper')
const GlossaryTerm = require('./glossary-term')
const HTMLDoc = require('./html-doc')
const moment = require('moment')
const { Template } = require('nunjucks')

/**
 * @typedef { 'DRAFT' | 'LIVE' } DocStatus 
 * @typedef GoogleFileInfo
 * @property {string} name
 * 
 * @typedef {import('./author-manager.js').Author} Author
 * @typedef {import('./render-manager').PageMetadata} PageMetadata
 */

/**
 * Data class for handling Google Doc model
 */
class GoogleDoc {
  static async fromJSON (json) {
    const file = {
      id: json.file.id,
      name: json.file.name
    }
    const googleDoc = new GoogleDoc(file)
    // googleDoc._documentID = json.id
    googleDoc.revisions = json.revisions
    // console.info('name: ' + json.file.name)
    googleDoc.html = await new HTMLDoc(json.html?.raw).initialize([])
    // console.info('setting html for: ' + file.name + ' body: ' + googleDoc.html._body)
    googleDoc.labelFields = json.labelFields.map(f => new GoogleDocField(f.field, f.fieldInfo))
    return googleDoc
  }

  /**
   * The real type of the file is "import('googleapis').drive_v3.Schema$File"
   * But we only use a subset of the properties
   * @param {GoogleFileInfo} file
   */
  constructor (file) {
    /** @private */
    this._file = file

    /** @private @type {GoogleDocRevision[] | undefined} */
    this.revisions = undefined

    /** @type {GoogleDocField[]} */
    this.labelFields = []

    /** @type {HTMLDoc | undefined} */
    this.html = undefined

    /** @private @type {string | undefined} */
    this.text = undefined
  }

  /**
   * @returns {moment.Moment}
   */
  get createdTimestamp () {
    return moment(this.file.createdTime)
  }

  /**
   * @returns {string}
   */
  get documentID () {
    if (!this.file.id) {
      throw new Error('This should never happen - there is no ID for the file')
    }
    return this.file.id
  }

  /**
   * @returns {import('googleapis').drive_v3.Schema$File}
   */
  get file () {
    return this._file
  }

  /**
   * @type {PageMetadata}
   */
  get metadata () {
    const permalink = this.fieldValueAsStringRequired('Permalink')
    let tags = []
    if (permalink.includes('blog')) {
      tags.push('blog')
    }
    const author = this.author()
    /** @type {PageMetadata} */
    const renderOptions = {
      author: 'John Kelvie',
      cardURL: this.fieldValueAsStringRequired('Card URL'),
      date: this.createdTimestamp.format('YYYY-MM-DD'),
      // highlights: await this._highlights(),
      docType: 'GOOGLE',
      layout: 'doc',
      permalink: permalink,
      sitemap: true,
      status: this.status,
      summary: this.fieldValueAsStringRequired('Summary'),
      summary_seo: this.fieldValueAsString('SEO Summary'),
      tags: tags.join(','),
      title: this.fieldValueAsString('Title') || this.name
      // url: request.url
    }
    return renderOptions
  }

  /**
   * @returns {string}
   */
  get name () {
    return /** @type {string} */ (this.file.name)
  }

  /**
   * @returns {string}
   */
  get ownerName () {
    return _.get(this.file, 'owners[0].displayName', 'Unknown')
  }

  /**
   * @returns {string[]}
   */
  get parents () {
    return /** @type {string[]} */ (_.get(this.file, 'parents', []))
  }

  /**
   * @type {DocStatus}
   */
  get status () {
    return /** @type {DocStatus} */ (this.fieldValueAsString('Status')) || 'DRAFT'
  }

  /**
   * @returns {string | undefined}
   */
  get slug () {
    return this.name.toLowerCase().split(' ').join('-')
  }

  /**
   *
   * @param {GoogleDocRevision[]} revisions
   * @returns {void}
   */
  addRevisions (revisions) {
    this.revisions = revisions
    this.revisions.sort((r1, r2) => r1.id - r2.id)
  }

  /**
   * @param {GoogleDocField} field
   * @returns {void}
   */
  addField (field) {
    this.labelFields.push(field)
  }

  /**
   * @returns {Author | undefined}
   */
  author () {
    const email = this.field('Authors')?.valueAsString() || 'jpk@bespoken.io'
    const author = AuthorManager.instance().lookupByEmail(email)
    return author
  }

  /**
   * @returns {string | undefined}
   */
  authorName () {
    return this.author()?.name
  }

  /**
   * @param {GlossaryTerm[]} [terms]
   * @returns {Promise<boolean>}
   */
  async fetchHTML (terms) {
    let response
    try {
      console.info('fetching html: ' + this.htmlURL())
      response = await axios.get(this.htmlURL(), {
        responseType: 'text'
      })
    } catch (e) {
      if (e.response.status === 400) {
        console.error('Bad request - could be that the file is a folder: ' + this.name)
      } else if (e.response.status === 401) {
        console.error('File is not publicly viewable: ' + this.name)
      } else {
        console.error('Error fetching HTML:', e)
      }
      // hrow e
    }

    if (!response) {
      return false
    }
    this.html = await new HTMLDoc(response.data).initialize(terms)
    return true
  }

  /**
   * @returns {Promise<string>}
   */
  async fetchText () {
    if (this.text) {
      return this.text
    }
    let response
    try {
      response = await axios.get(this.textURL())
    } catch (e) {
      console.error(e)
      throw e
    }
    this.text = /** @type {string} */ (response.data)
    return this.text
  }

  /**
   * @param {string} name
   * @returns {GoogleDocField | undefined}
   */
  field (name) {
    return this.labelFields.find(f => f.displayName === name)
  }

  /**
   *
   * @param {string} name
   * @returns {string | undefined}
   */
  fieldValueAsString (name) {
    return this.field(name)?.valueAsString()
  }


  /**
   *
   * @param {string} name
   * @returns {string}
   */
  fieldValueAsStringRequired (name) {
    const field = this.field(name)
    if (!field) {
      throw new Error('Required field does not exist: ' + name + ' for doc: ' + this.name)
    }

    const value = field.valueAsString()
    if (!value) {
      throw new Error('Required field does not have a value: ' + value)
    }
    return value
  }

  /**
   *
   * @param {string} parentID
   * @returns {boolean}
   */
  hasParent (parentID) {
    return (this.parents.includes(parentID))
  }

  /**
   * Derives the HTML URL automatically from the document ID
   * @returns {string}
   */
  htmlURL () {
    return `https://docs.google.com/feeds/download/documents/export/Export?id=${this.documentID}&exportFormat=html`
  }

  /**
   * @returns {GoogleDocRevision | undefined}
   */
  latestRevision () {
    return _.nth(this.revisions, -1)
  }

  /**
   * @returns {GoogleDocRevision | undefined}
   */
  publishedRevision () {
    return this.revisions?.find(r => r.published)
  }

  /**
   * Derives the HTML URL automatically from the document ID
   * @returns {string}
   */
  textURL () {
    return `https://docs.google.com/feeds/download/documents/export/Export?id=${this.documentID}&exportFormat=txt`
  }


  toJSON () {
    const json = {
      file: this._file,
      html: this.html,
      labelFields: this.labelFields,
      /** @type {Object<string, string | undefined>} */
      labels: {},
      name: this.name,
      ownerName: this.ownerName,
      slug: this.slug
    }
   
    for (const field of this.labelFields) {
      const fieldName = field.displayName
      const value = field.valueAsString()
      if (!fieldName) {
        continue
      }
      json.labels[fieldName] = value
    }
    return json
  }
}

/**
 * Holder for revision data coming from Google Drive API
 */
class GoogleDocRevision {
  /**
   *
   * @param {any} json
   */
  constructor (json) {
    /** @private */
    this.json = json

    /** @type {ScrapedRevision | undefined} */
    this.scrapedRevision = undefined

    /** @private @type {HTMLDoc | undefined} */
    this.html = undefined
  }

  /**
   * @returns {number}
   */
  get id () {
    return parseInt(this.json.id)
  }

  /**
   * @returns {string}
   */
  get htmlURL () {
    return this.json.exportLinks['text/html']
  }

  /**
   * @returns {moment.Moment}
   */
  get modifiedTime () {
    // Format is 2022-11-16T20:56:40.458Z
    return moment(this.json.modifiedTime)
  }

  /**
   * @returns {string | undefined}
   */
  get revisionName () {
    return this.scrapedRevision?.revisionName
  }

  /**
   * @returns {boolean}
   */
  get published () {
    return this.json.published
  }
}

/**
 * Holder for revision data coming from scaping Google Docs website
 */
class ScrapedRevision {
  /**
   *
   * @param {string} revisionName
   * @param {string} dateString
   * @param {string} collaboratorName
   */
  constructor (revisionName, dateString, collaboratorName) {
    this.revisionName = revisionName
    /** @private */
    this.dateString = dateString
    this.collaboratorName = collaboratorName
  }

  /**
   * @returns {moment.Moment}
   */
  get date () {
    // Format is November 15, 4:51 PM
    let date = this.dateString
    if (this.isLatest()) {
      date = this.revisionName
    }
    return moment(date, 'MMMM DD, hh:mm A')
  }

  /**
   * @returns {boolean}
   */
  isLatest () {
    return this.dateString === 'Current version'
  }
}

/**
 *
 */
class GoogleDocField {
  /**
   *
   * @param {*} field
   * @param {*} fieldInfo
   */
  constructor (field, fieldInfo) {
    this.field = field
    this.fieldInfo = fieldInfo
  }

  /**
   * @returns {string}
   */
  get displayName () {
    return this.fieldInfo.properties.displayName
  }

  /**
   * @returns {string | undefined}
   */
  valueAsString () {
    if (this.field.valueType === 'selection') {
      const selectionID = _.nth(this.field.selection, 0)
      if (!selectionID) {
        return undefined
      }

      const choice = this.fieldInfo.selectionOptions.choices.find(c => c.id === selectionID)
      if (!choice) {
        throw new Error('No selection choice found for ID: ' + selectionID)
      }

      return choice.properties.displayName
    } else if (this.field.valueType === 'user') {
      const userNames = this.field.user.map(u => u.emailAddress)
      return userNames.join(', ')
    } else if (this.field.valueType === 'text') {
      return this.field.text.join()
    }
    throw new Error('Not handled field type: ' + this.field.valueType)
  }

  toJSON () {
    return {
      field: this.field,
      fieldInfo: this.fieldInfo
    }
  }
}

module.exports = { GoogleDoc, GoogleDocField, GoogleDocRevision, ScrapedRevision }
