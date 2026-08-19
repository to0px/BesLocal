const GoogleDocsAccessor = require('../docpress/lib/google-docs-accessor')
require('dotenv').config()

const scraper = new GoogleDocsAccessor()
scraper.fetchRevisions('1aPfHtdfdoKLTGKoBNnHGBitP_07dXY6ecwhye3Mp64g').then((doc) => {
  console.info('latest: ' + doc.latestRevision()?.htmlURL)
  console.info('published: ' + doc.publishedRevision()?.htmlURL)
})
