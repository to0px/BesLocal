const GoogleDoc = require('./google-doc').GoogleDoc
/**
 *
 */
class GlossaryTerm {
  /**
   *
   * @param {GoogleDoc} doc
   */
  constructor (doc) {
    this.doc = doc
    this.term = doc.name
    this.synonyms = doc.field('Synonyms')?.valueAsString()?.split(',').map(s => s.trim()) || []
  }

  /**
   * @returns {string}
   */
  get id () {
    return this.doc.documentID
  }

  /**
   * @returns {string[]}
   */
  allTermsLowerCase () {
    let terms = [this.term]
    terms = terms.concat(this.synonyms)
    terms.sort((t1, t2) => t2.length - t1.length)
    return terms.map(t => t.trim().toLowerCase())
  }

  /**
   * @param {string} text
   * @returns {boolean}
   */
  matches (text) {
    return this.allTermsLowerCase().some(t => t === text.trim().toLowerCase())
  }
}

module.exports = GlossaryTerm
