const playwright = require('playwright')
const ScrapedRevision = require('./google-doc').ScrapedRevision
const Util = require('./util')

/**
 * Uses Playwright to get the names of revisions from Google Docs
 * This data is not available via API, so we use web scraping
 */
class GoogleDocsScraper {
  constructor () {
    /** @private @type {playwright.Page | undefined} */
    this.page = undefined
  }

  /**
   * @param {string} documentID
   * @returns {Promise<ScrapedRevision[]>}
   */
  async fetchRevisions (documentID) {
    const page = await this._openBrowser(documentID)

    // Click on version history
    await page.keyboard.press('Control+Alt+Shift+H')

    await Util.sleep(5000)
    const revisionHandles = await page.locator('.docs-revisions-tile').elementHandles()

    const revisions = []
    for (const revisionHandle of revisionHandles) {
      const textAreaHandle = await revisionHandle.$('.docs-revisions-tile-header textarea')
      const descriptorHandle = await revisionHandle.$('.docs-revisions-tile-descriptor')
      const collaboratorHandle = await revisionHandle.$('.docs-revisions-tile-collaborator-name')
      const revisionName = await textAreaHandle?.inputValue()
      const revisionDate = await descriptorHandle?.innerText()
      const collaborator = await collaboratorHandle?.innerText()

      // console.info('revision name: ' + revisionName)
      // console.info('descriptor: ' + revisionDate)
      // console.info('collaborator: ' + collaborator)

      if (!revisionName || !revisionDate || !collaborator) {
        console.error('Data missing for revision: ' + revisionDate)
        continue
      }
      revisions.push(new ScrapedRevision(revisionName, revisionDate, collaborator))
    }
    // await page.pause()
    return revisions
  }

  /**
   * @private
   * @param {string} documentID
   * @returns {Promise<playwright.Page>}
   */
  async _openBrowser (documentID) {
    const url = `https://docs.google.com/document/d/${documentID}/view`
    if (this.page) {
      // Close existing pages
      // for (const page of this.context.pages()) {
      //   await page.close()
      // }

      // Open a new page
      await this.page.goto(url)
      return this.page
    }

    const chromium = playwright.chromium
    const browser = await chromium.launch({
      channel: 'chrome',
      headless: false
    })

    // Create a new context and store it as an instance variable so we stay logged in
    const context = await browser.newContext()

    // const context = await browser.newContext(devices['iPhone 11'])
    this.page = await context.newPage()

    await this.page.goto(url)

    await this._handleModal(this.page)

    // Logging into Google
    await this.page.locator('a', { hasText: 'Sign in' }).click()
    await this.page.locator('input[type="email"]').fill('contact@bespoken.io')
    await this.page.locator('span', { hasText: 'Next' }).click()

    const googlePassword = process.env.GOOGLE_PASSWORD
    if (!googlePassword) {
      console.error('No variable set for GOOGLE_PASSWORD')
      process.exit(1)
    }
    await this.page.locator('input[type="password"]').fill(googlePassword)
    await this.page.locator('span', { hasText: 'Next' }).click()

    // The modal about pageless shows up again after login
    await this._handleModal(this.page)

    return this.page
  }

  /**
   * @private
   * @param {playwright.Page} page
   * @returns {Promise<void>}
   */
  async _handleModal (page) {
    try {
      const modalDialog = await page.locator('.modal-dialog-content').elementHandle({ timeout: 5000 })
      if (modalDialog) {
        await page.locator('button', { hasText: 'Got it' }).click()
      }
    } catch (e) {
      console.warn('No modal found')
    }
  }
}

module.exports = GoogleDocsScraper
