const _ = require('lodash')
const axios = require('./axios-wrapper')
const googleapis = require('googleapis')
const GoogleDocRevision = require('./google-doc').GoogleDocRevision
const GoogleUtil = require('./google-util')
const logger = require('./logger')('GDRIVE')

/**
 *
 */
class GoogleDriveAPI {
  constructor () {
    this._client = undefined
  }

  /**
   * @returns {any}
   */
  client () {
    if (this._client) {
      return this._client
    }
    this._client = GoogleUtil.loadCredentials()
    return this._client
  }

  /**
   * @param {string} id
   * @param {string[]} [labels]
   * @returns {Promise<googleapis.drive_v3.Schema$File | undefined>}
   */
  async fetchFileByID (id, labels) {
    const drive = googleapis.google.drive({
      auth: this.client(),
      version: 'v3'
    })

    const options = {
      fields: '*',
      fileId: id,
      supportsAllDrives: true
    }

    if (labels) {
      options.includeLabels = labels.join(',')
    }
    const response = await drive.files.get(options)

    if (!response.data) {
      return undefined
    }
    return response.data
  }

  /**
  * @param {string} labelID
  * @param {string} fieldID
  * @param {string} fieldValue
  * @returns {Promise<googleapis.drive_v3.Schema$FileList>}
  */
  async fetchFilesByLabel (labelID, fieldID, fieldValue) {
    const drive = googleapis.google.drive({
      auth: this.client(),
      version: 'v3'
    })

    // const query = `labels/${labelID}.${fieldID} = ${fieldValue}`
    // const query = `labels/${labelID}.${fieldID} IS NOT NULL`
    // const query = `'labels/${labelID}' in labels`
    const query = `labels/${labelID}.${fieldID} is not null`
    // console.info('query: ' + query)
    const filesResponse = await drive.files.list({
      // fields: 'files(createdTime, id, name, owners)',
      fields: '*',
      includeItemsFromAllDrives: true,
      includeLabels: labelID,
      q: query,
      supportsAllDrives: true
    })
    return filesResponse.data
  }

  /**
   * @param {string} fileName
   * @returns {Promise<googleapis.drive_v3.Schema$File | undefined>}
   */
  async fetchFileByName (fileName) {
    return _.nth(await this._query(`name = '${fileName}'`), 0)
  }

  /**
   * @param {string} fileID
   * @returns {Promise<googleapis.drive_v3.Schema$LabelList | undefined>}
   */
  async fetchLabelsForFile (fileID) {
    const drive = googleapis.google.drive({
      auth: this.client(),
      version: 'v3'
    })

    const response = await drive.files.listLabels({
      fileId: fileID
    })

    console.info('list labels: ' + JSON.stringify(response.data))
    if (!response.data) {
      return undefined
    }

    return response.data
  }

  /**
   * @param {string} fileID
   * @returns {Promise<GoogleDocRevision[]>}
   */
  async fetchRevisions (fileID) {
    const drive = googleapis.google.drive({
      auth: this.client(),
      version: 'v3'
    })

    const response = await drive.revisions.list({
      fields: 'revisions(id, kind, modifiedTime, published, exportLinks)',
      fileId: fileID
    })

    const revisions = []
    if (!response.data.revisions) {
      return revisions
    }

    for (const revision of response.data.revisions) {
      // console.info('revision: ' + JSON.stringify(revision, null, 2))
      if (!revision.id) {
        console.error('Not retrieving detailed metadata')
        continue
      }

      revisions.push(new GoogleDocRevision(revision))
      // console.info('revision info: ' + JSON.stringify(revisionResponse.data, null, 2))
    }

    return revisions
  }

  /**
   * @param {string} labelID
   * @returns {Promise<LabelInfo>}
   */
  async fetchLabelInfo (labelID) {
    if (!this._client) {
      throw new Error('Need to call another method first to get access token!')
    }

    let response
    try {
      logger.info('looking for labelID: ' + labelID + ' with token: ' + this._client.credentials.access_token)
      response = await axios.get(`https://drivelabels.googleapis.com/v2/labels/${labelID}?view=LABEL_VIEW_FULL`, {
        headers: {
          Authorization: `Bearer ${this._client.credentials.access_token}`,
          'GData-Version': '3.0'
        }
      })
    } catch (e) {
      logger.error('Could not get label - perhaps you need to publish the latest changes (known bug)', e)
      throw new Error('Could not get label - perhaps you need to publish the latest changes (known bug)')
    }

    const label = /** @type {LabelInfo} */ (response.data)
    return label
  }



  /**
   * @param {string} labelID
   * @returns {Promise<LabelInfo>}
   */
  async fetchLabelInfoNodejs (labelID) {
    if (!this._client) {
      throw new Error('Need to call another method first to get access token!')
    }

    let response
    try {
      logger.info('looking for labelID: ' + labelID + ' with token: ' + this._client.credentials.access_token)
      const service = googleapis.google.drivelabels(
        {
          auth: this.client(),
          version: 'v2',
        }
      )
      const params = {
        'view': 'LABEL_VIEW_FULL'
      };
      response = await service.labels.list(params)
      logger.info('response: ' +JSON.stringify(response, null, 2))
    } catch (e) {
      logger.error('Could not get label - perhaps you need to publish the latest changes (known bug)', e)
      throw new Error('Could not get label - perhaps you need to publish the latest changes (known bug)')
    }

    const label = /** @type {LabelInfo} */ (response.data)
    return label
  }

  /**
   * @param {string} collectionID
   * @param {string[]} [labels]
   * @returns {Promise<googleapis.drive_v3.Schema$File[]>}
   */
  async listFiles (collectionID, labels) {
    return this._query(`'${collectionID}' in parents`, labels)
  }

  /**
   * @param {string[]} folderIDs
   * @param {string[]} [labels]
   * @returns {Promise<googleapis.drive_v3.Schema$File[]>}
   */
  async listFilesByFolders (folderIDs, labels) {
    let query = ''
    for (const id of folderIDs) {
      if (query.length > 0) {
        query += ' OR '
      }
      query += `'${id}' in parents`
    }
    return this._query(query, labels)
  }

  /**
   * @private
   * @param {string} query
   * @param {string[]} [labels]
   * @returns {Promise<googleapis.drive_v3.Schema$File[]>}
   */
  async _query (query, labels) {
    const drive = googleapis.google.drive({
      auth: this.client(),
      version: 'v3'
    })

    // console.info('query: ' + query)
    const listOptions = {
      fields: 'files(createdTime, id, labelInfo, name, owners, parents)',
      includeItemsFromAllDrives: true,
      q: query,
      supportsAllDrives: true
    }

    if (labels) {
      listOptions.includeLabels = labels.join(',')
    }

    let response
    try {
      response = await drive.files.list(listOptions)
    } catch (e) {
      console.error('Got error on response: ', e)
    }

    if (!response?.data.files) {
      return []
    }
    return response.data.files
  }
}

/**
 * @typedef LabelInfo
 * @property {FieldInfo[]} fields
 *
 * @typedef FieldInfo
 * @property {string} id
 * @property {Object} properties
 * @property {string} properties.displayName
 * @property {Object} selectionOptions
 * @property {ChoiceInfo[]} selectionOptions.choices
 *
 * @typedef ChoiceInfo
 * @property {string} id
 * @property {string} properties.displayName
 *
 */

module.exports = GoogleDriveAPI
