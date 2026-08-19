const google = require('googleapis').google

/**
 *
 */
class GoogleDocsAPI {
  /**
   * @param {string} documentID
   * @returns {Promise<import('googleapis').docs_v1.Schema$Document>}
   */
  async fetchDocument (documentID) {
    const client = this._loadCredentials()

    const docs = google.docs({
      auth: client,
      version: 'v1'
    })
    // const url = `https://docs.googleapis.com/v1/documents/${documentID}?apiKey=${process.env.GOOGLE_API_KEY}`
    // console.info('url: ' + url)
    // const response = await axios.get(url)
    const response = await docs.documents.get({
      documentId: documentID
    })
    console.log(`The title of the document is: ${response.data.title}`)
    return response.data
  }

  /**
   * Reads previously authorized credentials from the save file.
   * @private
   * @returns {any}
   */
  _loadCredentials () {
    try {
      const credentials = {
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
        type: 'authorized_user'

      }
      return google.auth.fromJSON(credentials)
    } catch (err) {
      console.error('error: ' + err)
      return null
    }
  }
}

module.exports = GoogleDocsAPI
