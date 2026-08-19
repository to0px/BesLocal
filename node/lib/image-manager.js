const axios = require('./axios-wrapper')
const logger = require('./logger')('IMGMGR')

/**
 *
 */
class ImageManager {
  constructor () {
    /** @type {Object<string, Image>} */
    this.cache = {}
  }

  /**
   *
   * @param {string} url
   * @returns {Promise<Image>}
   */
  async fetch (url) {
    let fullURL = url
    if (!url.startsWith('http')) {
      fullURL = 'https://' + url
    }

    if (this.cache[fullURL]) {
      // console.info('image from cache: ' + fullURL)
      return this.cache[fullURL]
    }

    console.info('fetch image: ' + fullURL)
    const imageResponse = await axios.get(fullURL, {
      responseType: 'arraybuffer'
    })

    if (imageResponse.status !== 200) {
      throw new Error('Unable to fetch image: ' + imageResponse.status + ' message: ' + imageResponse.statusText)
    }

    const image = new Image(imageResponse)
    this.cache[fullURL] = image
    return image
  }

  /**
   *
   * @param {string} url
   * @returns {string}
   */
  substitute (url) {
    let urlPath = url
    if (urlPath.startsWith('https://')) {
      urlPath = urlPath.slice('https://'.length)
    }
    
    const baseURL = process.env.LOCAL ? 'http://localhost:3000' : 'https://bespoken.ai'
    // logger.info('looking for image: ' + url + ' using baseURL: ' + baseURL)
    // const baseURL = process.env.RENDER ? 'https://docpress.conversational-ai.io' : 
    return `${baseURL}/image/${urlPath}`
  }
}

/**
 *
 */
class Image {
  /**
   *
   * @param {axios.AxiosResponse<any,any>} response
   */
  constructor (response) {
    this.response = response
  }

  /**
   * @returns {string | undefined}
   */
  get contentType () {
    const contentType = this.response.headers['content-type']
    if (!contentType) {
      return undefined
    }
    return contentType
  }

  /**
   * @returns {Buffer}
   */
  get data () {
    return this.response.data
  }

  /**
   * @returns {any}
   */
  get headers () {
    return this.response.headers
  }

  /**
   * @returns {number}
   */
  get size () {
    return this.data.length
  }
}
module.exports = ImageManager
