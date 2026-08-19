const fs = require('fs')

/**
 *
 */
class Util {

  /**
   * @orivate
   * @param {string} filePath
   * @returns {Promise<boolean>}
   */
  static fileExists (filePath) {
    return fs.promises.access(filePath, fs.constants.F_OK).then(() => true).catch(() => false)
  }

  /**
   *
   * @param {number} timeout
   * @returns {Promise<void>}
   */
  static async sleep (timeout) {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve()
      }, timeout)
    })
  }
}

module.exports = Util
