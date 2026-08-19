const axios = require('./axios-wrapper')
const ImageManager = require('./image-manager')
const jsdom = require('jsdom')
const GitHubAccessor = require('./github-accessor')
const GlossaryTerm = require('./glossary-term')

/**
 *
 */
class HTMLDoc {
  /**
   * @param {string} htmlString
   */
  constructor (htmlString) {
    /** @private */
    this._raw = htmlString

    /** @private @type {jsdom.JSDOM | undefined} */
    this._dom = undefined

    /** @private @type {HTMLElement | undefined} */
    this._body = undefined

    /** @private @type {any | undefined} */
    this._style = undefined

    /** @private @type {Header[]} */
    // this.headers = []
  }

  /**
   * @returns {string}
   */
  get content () {
    return this.dom.serialize()
  }


  /**
   * @returns {string | undefined}
   */
  get body () {
    return this._body?.innerHTML
  }

  /**
   * @returns {jsdom.JSDOM}
   */
  get dom () {
    if (!this._dom) {
      throw new Error('clean method must be called first')
    }
    return this._dom
  }


  /**
   * @returns {string | undefined}
   */
  get style () {
    return this._style?.outerHTML
  }

  /**
   * @returns {string | undefined}
   */
  get subtitle () {
    return this._textContent('.subtitle')
  }

  /**
   * @returns {string | undefined}
   */
  get thumbnail () {
    return this.dom.window.document.querySelector('img')?.src
  }

  /**
   * @returns {string | undefined}
   */
  get title () {
    return this._textContent('.title')
  }

  /**
   * @param {GlossaryTerm[]} [terms]
   * @returns {Promise<HTMLDoc>}
   */
  async initialize (terms) {
    this._dom = new jsdom.JSDOM(this._raw)

    const googleStyles = this._dom.window.document.querySelector('style')
    const documentStyles = this._dom.window.document.createElement('link')
    documentStyles.setAttribute('rel', 'stylesheet')
    documentStyles.setAttribute('href', '/static/css/document.css')
    // documentStylesHolder.innerHTML = '<link rel="stylesheet" href="/static/css/document.css" />'
    // @ts-ignore
    // console.info('document style: ' + JSON.stringify(documentStylesHolder, null, 2))
    // googleStyles?.after(documentStylesHolder?.children?.item(0))
    googleStyles?.insertAdjacentElement('afterend', documentStyles)

    // Remove comments that come in the form of <sup> tag footnotes
    const supElements = this._dom.window.document.getElementsByTagName('sup')
    for (let i = 0; i < supElements.length; i++) {
      const element = supElements.item(i)
      element?.parentElement?.removeChild(element)
    }

    // Remove the links/text at the bottom of the page
    const hrefElements = this._dom.window.document.getElementsByTagName('a')
    for (let i = 0; i < hrefElements.length; i++) {
      const element = hrefElements.item(i)

      if (element?.getAttribute('id')?.startsWith('cmnt') && !element.getAttribute('class')?.includes('github')) {
        element.parentElement?.parentElement?.remove()
      } else {
        const href = element?.getAttribute('href')
        // Google puts https://www.google.com in front of all links - we remove it :-)
        if (href) {
          const newURL = this._cleanURL(href)
          if (!newURL.includes('bespoken.ai')) {
            element?.setAttribute('target', '_blank')
          }
          // console.info('cleaning url: ' + href + ' to: ' + newURL)
          element?.setAttribute('href', newURL)
          // Check the link
          this._checkLink(newURL)
        }
      }
    }

    const spanElements = this._dom.window.document.getElementsByTagName('span')
    for (let i = 0; i < spanElements.length; i++) {
      const spanElement = spanElements.item(i)
      const textContent = spanElement?.textContent?.trim()
      // Turn GitHub links into code
      if (spanElement && textContent?.startsWith('https://github')) {
        this._addClass(spanElement, 'code')
        const lines = await new GitHubAccessor().urlToCode(textContent)
        if (!lines) {
          console.warn('no code found for github url: ' + textContent)
          continue
        }

        spanElement.innerHTML = lines?.join('<br />')

        // Add a link to the source code after the code
        const sourceCodeLink = this._dom.window.document.createElement('div')
        if (sourceCodeLink) {
          sourceCodeLink.innerHTML = `<div class="github"><a class="github italic" target="_blank"href="${textContent}">View on GitHub</a></div>`
          // sourceCodeLink.innerHTML = '<span class="github">Source</span>'
          // sourceCodeLink.innerHTML = '<b>Source</b><br>'
        }
        if (sourceCodeLink.firstChild) {
          spanElement.parentNode?.insertBefore(sourceCodeLink.firstChild, spanElement.nextSibling)
        }

        // console.info('span: ' + sourceCodeLink.firstChild.innerHTML)
        // Turn single line code blocks with ``` into code editors
      } else if (spanElement && textContent?.startsWith('```') && textContent.endsWith('```')) {
        const content = textContent.split('```').join('')
        if (content.length === 0) {
          continue
        }
        spanElement.innerHTML = content
        this._addClass(spanElement, 'code')
      }
    }

    // For some reason, images do not work until loaded once
    // We rotate through them loading each one
    const imageElements = this._dom.window.document.getElementsByTagName('img')
    for (let i = 0; i < imageElements.length; i++) {
      const image = imageElements.item(i)
      this._handleImageURL(image)
    }

    // Remove style attributes from all images
    const rootElement = this._dom.window.document.getElementsByTagName('body').item(0)
    this._cleanElementsRecursive(rootElement, terms)
    
    this._body = rootElement || undefined
    this._style = this._dom.window.document.getElementsByTagName('style').item(0)
    // console.info('style: ' + this._style?.outerHTML)
    // console.info('style: ' + styleElements)
    return this
  }

  /**
   * @param {string} selector
   * @returns {string}
   */
  select (selector) {
    const matches = this.dom.window.document.querySelectorAll(selector)
    return matches.toString()
  }

  toJSON () {
    return {
      content: this.content,
      raw: this._raw,
      subtitle: this.subtitle,
      thumbnail: this.thumbnail,
      title: this.title
    }
  }
  
  /**
   * @private
   * @param {any} element
   * @param {string} className
   * @returns {void}
   */
  _addClass (element, className) {
    // console.info('element tag name: ' + element.tagName)
    if (element.tagName?.toLowerCase() === 'br') {
      return
    }

    let classes = element.getAttribute('class')
    if (classes && classes.length > 0) {
      classes = `${className} ${classes}`
    } else {
      classes = className
    }
    element.setAttribute('class', classes)
  }

  /**
   * Checks a URL and justs prints a debug error for now
   * @param {string} url
   * @returns {Promise<void>}
   */
  async _checkLink (url) {
    // console.trace()
    if (url.startsWith('mailto')) {
      return
    }

    try {
      await axios.get(url)
    } catch (e) {
      // console.error(`Link checker for ${this.title}, error getting: ${url} error: ${e.message}`)
    }
  }

  /**
   * @private
   * @param {any} element
   * @param {GlossaryTerm[]} [terms]
   * @returns {void}
   */
  _cleanElementsRecursive (element, terms) {
    if (!element.getAttribute) {
      return
    }

    // Remove the style attribute from image tags
    if (element.tagName === 'IMG' && element.getAttribute('style')) {
      element.removeAttribute('style')
      // Also remove the style from the parent
      element.parentElement.removeAttribute('style')
    }

    // Hide elements that are empty
    // if ((element.tagName === 'SPAN' || element.tagName === 'P') && _.trim(element.textContent).length === 0) {
    //   this._addClass(element, 'hidden')
    // }

    // Replace glossary terms, if we have them
    if (terms && element.tagName === 'SPAN' && !element.getAttribute('class')?.includes('code')) {
      // Do not glossarify spans with child elements
      if (element.childNodes.length > 0) {
        // console.info('span already has inner elements! Skipping')
      } else {
        element.innerHTML = this._glossarify(element.textContent, terms)
      }
    }

    this._addClass(element, 'override')
    for (let i = 0; i < element.childNodes.length; i++) {
      const childElement = element.childNodes.item(i)
      this._cleanElementsRecursive(childElement, terms)
    }
  }

  /**
   *
   * @param {string} url
   * @returns {string}
   */
  _cleanURL (url) {
    const urlPrefix = 'https://www.google.com/url?q='
    if (url.startsWith(urlPrefix)) {
      url = url.substring(urlPrefix.length)
      const extraParams = url.indexOf('&sa')
      if (extraParams !== -1) {
        url = url.substring(0, extraParams)
      }
    }
    // Fix any URL encoding issues
    url = decodeURIComponent(url)
    return url
  }

  /**
   * @param {string} text
   * @param {GlossaryTerm[]} terms
   * @returns {string}
   */
  _glossarify (text, terms) {
    for (const term of terms) {
      for (const synonym of term.allTermsLowerCase()) {
        // console.info('synonym: ' + synonym)
        if (text.toLowerCase().includes(synonym)) {
          const textMatch = text.substring(text.toLowerCase().indexOf(synonym), text.toLowerCase().indexOf(synonym) + synonym.length)
          console.info('text match: ' + textMatch)
          text = text.split(textMatch).join(`<a class="glossary" glossary-id="${term.doc.documentID}" >${textMatch}</a>`)
          break
        }
      }
    }
    return text
  }

  /**
   * @private
   * @param {any} image
   * @returns {void}
   */
  _handleImageURL (image) {
    const url = image.getAttribute('src')
    // console.info('image url: ' + url)
      
    if (!url) {
      return undefined
    }

    if (!url.includes('googleusercontent')) {
      return url
    }

    const imageManager = new ImageManager()
    const newURL = imageManager.substitute(url)
    image.setAttribute('src', newURL)
  }

  /**
   * @private
   * @param {string} selector
   * @returns {string | undefined}
   */
  _textContent (selector) {
    const content = this.dom.window.document.querySelector(selector)?.textContent
    if (!content) {
      return undefined
    }
    return content
  }
}

/**
 * @typedef GoogleDocStruct
 * @property {string} title
 * @property {Body} body
 * @property {Object<string, InlineObject>} inlineObjects
 *
 * @typedef Body
 * @property {Content[]} content
 *
 * @typedef InlineObject
 * @property {object} inlineObjectProperties
 * @property {object} inlineObjectProperties.embeddedObject
 * @property {object} inlineObjectProperties.embeddedObject.imageProperties
 * @property {string} inlineObjectProperties.embeddedObject.imageProperties.sourceUri
 *
 * @typedef Content
 * @property {Paragraph} [paragraph]
 *
 * @typedef Paragraph
 * @property {Object} bullet
 * @property {Element[]} elements
 * @property {Style} paragraphStyle
 *
 * @typedef Element
 * @property {InlineObjectElement} inlineObjectElement
 * @property {TextRun} textRun
 *
 * @typedef Style
 * @property {string} namedStyleType
 * @property {string} spacingMode
 *
 * @typedef InlineObjectElement
 * @property {string} inlineObjectId
 *
 * @typedef TextRun
 * @property {string} content
 * @property {TextStyle} textStyle
 *
 * @typedef TextStyle
 * @property {boolean} bold
 * @property {boolean} italic
 * @property {Object} link
 * @property {string} link.url
 */

module.exports = HTMLDoc
