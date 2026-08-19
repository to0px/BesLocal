if (!process.env.ENV) {
  console.error('Environment variable ENV must be set')
  process.exit(1)
}

console.info('ENV: ' + process.env.ENV)
const Server = require('../lib/server')
const server = new Server()
server.start()

process.on('uncaughtException', (e) => {
  console.error(e.stack)
})

process.on('unhandledRejection', (e) => {
  console.trace()
  console.info(JSON.stringify(e))
  // @ts-ignore
  console.error(e?.stack)
})
