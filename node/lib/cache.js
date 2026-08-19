const fs = require('fs').promises
const logger = require('./logger')('CACHE')
const path = require('path')
const Util = require('./util')

const BASE_PATH = './data/cache'
class Cache {
  async clear () {
    if (require('fs').existsSync('./data/cache/articles.json')) {
      await fs.rm('./data/cache/articles.json')
    }
  }
  
  /**
   * 
   * @param {string} key 
   * @returns {Promise<any | undefined>}
   */
  async get(key, refresh) {
    if (refresh) {
      this.clear()
      return undefined
    }
    const cachePath = path.join(BASE_PATH, key)
    if (await Util.fileExists(cachePath) === false) {
      return undefined
    }
    const fileContents = await fs.readFile(cachePath, 'utf-8')
    try {
      return JSON.parse(fileContents)
    } catch (e) {
      logger.error("Error parsing cache file - deleting: ", e)
      try {
        fs.unlink(cachePath)
      } catch (ee) {}
      return undefined
    }
  }

  /**
   * @param {string} key
   * @returns {Promise<string | undefined>}
   */
  async raw (key) {
    const cachePath = path.join(BASE_PATH, key)
    if (await Util.fileExists(cachePath) === false) {
      return undefined
    }
    const fileContents = await fs.readFile(cachePath, 'utf-8')
    return fileContents
  }

  /**
   * 
   * @param {string} key 
   * @param {any} value 
   * @returns {Promise<void>}
   */
  async set(key, value) {
    // console.info('set local: ' + process.env.LOCAL)
    // if (process.env.LOCAL !== 'true') {
    //   return
    // }
    const cachePath = path.join(BASE_PATH, key)
    const fileContents = JSON.stringify(value, null, 2)
    await fs.writeFile(cachePath, fileContents)
  }


}

module.exports = Cache