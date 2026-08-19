require('@dotenvx/dotenvx').config({ path: ['conf/.env.local', `conf/.env.${process.env.ENV}`, 'conf/.env'] })

console.info('read keys local: ' + process.env.LOCAL)
const cors = require('cors')
const express = require('express')
const GoogleDocsManager = require('./google-docs-manager')
const http = require('http')
const ImageManager = require('./image-manager')
const logger = require('./logger')('SERVER')
const nunjucks = require('nunjucks')
const Path = require('path')
const RenderManager = require('./render-manager')





/**
 * REST server
 */
class Server {
  /**
   * @returns {Promise<Server>}
   */
  static async instance () {
    if (!Server.singleton) {
      Server.singleton = new Server()
      await Server.singleton.start()
    }
    return Server.singleton
  }

  constructor () {
    this.app = express()

    this.server = undefined
    this.imageManager = new ImageManager()
  }

  /**
   * @returns {Promise.<Server>}
   */
  async start () {
    this.app = express()
    const port = process.env.PORT || 3000
    const host = process.env.HOST || '0.0.0.0'
    const renderManager = new RenderManager()
    await renderManager.initialize()

    const nunjucksHome = Path.join(__dirname, '../web')
    // console.info('nunjucks home: ' + nunjucksHome)
    // nunjucks.configure(nunjucksHome, {
    //   express: this.app,
    //   noCache: true
    // })
    this.app.use(cors())
    this.app.use(express.json({ limit: '50mb' }))
    this.app.use(express.urlencoded({ extended: true }))

    // @ts-ignore
    this.app.use(async (request, response, next) => {
      if (request.query.refresh === 'true') {
        await renderManager.resetCache()
      }
      next()
    })

    this.app.get('/', async (request, response) => {
      renderManager.renderHome(request, response)
    })


    this.app.get('/cache', async (request, response) => {
      const fileContents = await renderManager.googleDocsManager.localOnlyCache.raw('articles.json')
      response.type('application/json').send(fileContents)
    })

    this.app.get('/sitemap.xml', async (request, response) => {
      logger.info('rendering sitemap')
      const sitemap = await renderManager.siteMap()
      response.type('application/xml').send(sitemap)
    })


    this.app.get('/image/*', async (request, response) => {
      const urlToFetch = request.url.slice('/image/'.length)
      const image = await this.imageManager.fetch(urlToFetch)

      if (image.contentType) {
        response.contentType(image.contentType)
      } else {
        response.contentType('image/png')
      }
      response.send(image.data)
    })


    this.app.get('/related', async (request, response) => {
      const path = /** @type {string | undefined} */ (request.query.path)
      logger.info('fetch related path: ' + path)
      if (!path) {
      
        response.send({
          articles: []
        })
        return
      }

      const articles = await renderManager.fetchRelated(path)
      response.send(JSON.stringify({
        related: articles
      }, null, 2))
    })




    // This is to support the old style of page-loading
    this.app.get('/article/:title', async (request, response) => {
      const title = request.params.title
      const preview = request.query.preview === 'true' || process.env.PREVIEW === 'true'
      const renderManager = new RenderManager()
      renderManager.renderPage(title, { bodyOnly: true, preview }, request, response)
    })

    //This was added for deleting "/"" in final media files
    const staticHome = Path.join(__dirname, '../../site/static')
    this.app.use('/static', express.static(staticHome))



    this.app.get(['/*', '/*/*'], async (request, response, next) => {
      if (request.url.endsWith('.css')
        || request.url.endsWith('.jpg')
        || request.url.endsWith('.js')
        || request.url.endsWith('.png') 
        || request.url.endsWith('.svg')) {
        next()
        return
      }

      if (request.path.startsWith('/.well-known')
        || request.path.startsWith('/image-bitmap-data-url-worker')) {
        response.send('')
        return
      }

      if (!request.path.endsWith('/')) {
        response.redirect(request.path + '/')
        return
      }

      const preview = request.query.preview === 'true' || process.env.PREVIEW === 'true'
      logger.info('page url requested: ' + request.path + ' preview: ' + preview)
      const rendered = await renderManager.renderPage(request.path, { bodyOnly: false, preview }, request, response)
      if (!rendered) {
        next()
      }
    })

    /*Comment position
    const staticHome = Path.join(__dirname, '../../site/static')
    this.app.use('/static', express.static(staticHome))*/

    this.app.get(['/ping'], (request, response) => {
      response.end(`SERVE VERSION: ${process.env.npm_package_name}@${process.env.npm_package_version}`)
    })

    this.app.use('/', express.static('./web'))

    return new Promise((resolve) => {
      this.app.set('port', port)

      this.server = undefined
      if (process.env.SSL_CERT_FILE && process.env.SSL_KEY_FILE) {
        console.info('Creating SSL server with: ' + process.env.SSL_CERT_FILE)
        const options = {
          cert: require('fs').readFileSync(process.env.SSL_CERT_FILE),
          key: require('fs').readFileSync(process.env.SSL_KEY_FILE)
        }
        this.server = require('https').createServer(options, this.app)
      } else {
        this.server = http.createServer(this.app)
      }

      this.server.listen(port, host, () => {
        console.info(`Server started. Listening at http://${host}:${port}`)
        console.info(`Server started. Listening at http://localhost:${port}`)
        resolve(this)
      })
    })
  }

  /**
   * @returns {Promise<void>}
   */
  async stop () {
    console.info('stopping server')
    return new Promise((resolve) => {
      if (!this.server) {
        resolve()
        return
      }

      this.server.close((error, count) => {
        console.info('Server Stopped - count: ' + count + ' Error: ' + error)
        resolve()
      })
    })
  }
}

/** @type {Server | undefined} */
Server.singleton = undefined
module.exports = Server

process.on('uncaughtException', (e) => {
  /** @type {any} */
  const error = e
  if (error.stack) {
    console.error('UncaughtException: ' + error.stack)
  } else {
    console.error('UncaughtException: ' + e)
  }
})

process.on('unhandledRejection', (e) => {
  /** @type {any} */
  const error = e
  if (error.stack) {
    console.error('UnhandledRejection: ' + error.stack)
  } else {
    console.error('UnhandledRejection: ' + e)
  }
})
