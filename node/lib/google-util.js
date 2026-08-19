const authenticate = require('@google-cloud/local-auth').authenticate
const fs = require('fs').promises
const google = require('googleapis').google
const path = require('path')
const process = require('process')

const CREDENTIALS_PATH = path.join(process.cwd(), 'conf/oauth-bespokenai.json')
const TOKEN_PATH = path.join(process.cwd(), 'conf/token.json')

/**
 *
 */
class GoogleUtil {
  /**
   * @returns {Promise<any>}
   */
  static async authorize () {
    // If modifying these scopes, delete token.json.
    const SCOPES = ['https://www.googleapis.com/auth/documents.readonly',
      'https://www.googleapis.com/auth/drive.readonly',
      'https://www.googleapis.com/auth/drive.labels']
    // The file token.json stores the user's access and refresh tokens, and is
    // created automatically when the authorization flow completes for the first
    // time.

    const client = await authenticate({
      keyfilePath: CREDENTIALS_PATH,
      scopes: SCOPES

    })

    await GoogleUtil._saveCredentials(client)
  }

  /**
   * Reads previously authorized credentials from the save file.
   * @returns {any}
   */
  static loadCredentials () {
    try {
      const credentials = {
        client_id: process.env.DOCPRESS_CLIENT_ID,
        client_secret: process.env.DOCPRESS_CLIENT_SECRET,
        refresh_token: process.env.DOCPRESS_REFRESH_TOKEN,
        type: 'authorized_user'
      }
      // console.info('credentials: ' + JSON.stringify(credentials, null, 2))
      return google.auth.fromJSON(credentials)
    } catch (err) {
      console.error('error: ' + err)
      return null
    }
  }

  /**
   * @private
   * @param {any} client
   * @returns {Promise<any>}
   */
  static async _saveCredentials (client) {
    const content = await fs.readFile(CREDENTIALS_PATH, 'utf-8')
    const keys = JSON.parse(content)
    const key = keys.installed || keys.web
    const payload = JSON.stringify({
      client_id: key.client_id,
      client_secret: key.client_secret,
      refresh_token: client.credentials.refresh_token,
      type: 'authorized_user'

    })
    await fs.writeFile(TOKEN_PATH, payload)
  }
}

module.exports = GoogleUtil
