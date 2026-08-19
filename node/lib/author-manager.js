/**
 *
 */
class AuthorManager {
  /**
   * @returns {AuthorManager}
   */
  static instance () {
    return AuthorManager._singleton
  }

  constructor () {
    /** @private @type {Author[] | undefined} */
    this.authors = undefined
    this.initialize()
  }

  /**
   * @private
   * @returns {AuthorManager}
   */
  initialize () {
    const authorsData = require('fs').readFileSync(__dirname + '/../conf/authors.json', 'utf-8')
    const authorsJSON = JSON.parse(authorsData)
    // console.info('authors json: ' + JSON.stringify(authorsJSON, null, 2))
    this.authors = authorsJSON.authors
    return this
  }

  /**
   *
   * @param {string} email
   * @returns {Author | undefined}
   */
  lookupByEmail (email) {
    const author = this.authors?.find(a => {
      return a.email === email
    })
    return author
  }
}
AuthorManager._singleton = new AuthorManager()

/**
 * @typedef Author
 * @property {string} email
 * @property {string} name
 * @property {string} linkedIn
 * @property {string} twitter
 */
module.exports = AuthorManager
