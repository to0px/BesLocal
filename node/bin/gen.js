const Docpress = require('../lib/docpress-manager')

const docpress = new Docpress()
docpress.fetchArticles().then(() => {
  console.info('generating articles')
})