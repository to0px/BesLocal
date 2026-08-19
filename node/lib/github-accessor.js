const axios = require('./axios-wrapper')
/**
 *
 */
class GitHubAccessor {
  /**
   *
   * @param {string} url
   * @returns {Promise<string[] | undefined>}
   */
  async urlToCode (url) {
    // https://github.com/jkelvie/playbook/blob/main/Phase1/test/wellbeing-action.test.js#L5-L10
    const urlParsed = url.match(/https:\/\/github.com\/(.*?)\/(.*?)\/blob\/(.*?)\/(.*)#L([0-9]*)-L([0-9]*)/)
    if (!urlParsed) {
      return undefined
    }

    const organization = urlParsed[1]
    const repository = urlParsed[2]
    const branch = urlParsed[3]
    const file = urlParsed[4]

    const lineStart = parseInt(urlParsed[5])
    const lineEnd = parseInt(urlParsed[6])
    const lines = await this.fetchCode(organization, repository, branch, file)
    if (lines.length === 1) {
      return lines
    }
    return lines.slice(lineStart - 1, lineEnd)
  }

  /**
   * @param {string} organization
   * @param {string} repository
   * @param {string} branch
   * @param {string} file
   * @returns {Promise<string[]>}
   */
  async fetchCode (organization, repository, branch, file) {
    // https://raw.githubusercontent.com/conversational-ai-in-practice/web/main/src/lib/eleventy-manager.js?token=GHSAT0AAAAAAB2UVDLK6YRT7UX5BIJ27RIGY563GBQ
    const url = `https://raw.githubusercontent.com/${organization}/${repository}/${branch}/${file}`
    // console.info('github url: ' + url)
    /** @type {import('axios').AxiosResponse} */
    let response
    try {
      response = await axios.get(url)
    } catch (e) {
      console.error('Could not find code for: ' + url)
      return ['Code sample missing']
    }
    const code = response.data
    const lines = code.split('\n')
    return lines
  }
}

module.exports = GitHubAccessor
