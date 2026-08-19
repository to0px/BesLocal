import Helper from './helper.js'

class Docpress {
  /**
   * 
   * @param {string} article 
   */
  static async run (article) {
    console.info('loading article: ' + article)
    const docpress = new Docpress()
    // docpress.loadArticle()
    if (window.location.href.includes('localhost')) {
      if (document.getElementById('reloader')) {
        // @ts-ignore
        document.getElementById('reloader').style.setProperty('display', 'block')
      }
      
    }
    
    // @ts-ignore
    window.loadArticle = docpress.loadArticle.bind(docpress)
    // @ts-ignore
    docpress.loadArticle(article)
  }
  constructor () {
    this.baseURL = window.location.origin
    if (window.location.href.includes('localhost')) {
      this.baseURL = 'http://localhost:3000'
    }
  }

  loadArticle (article, refresh = false) {
    this.fetchArticle(article, refresh).then((s) => {
      console.info('found: ' + s)
      // @ts-ignore
      document.getElementById('article').innerHTML = s
    })

  }
  
  /**
   * 
   * @param {string} slug 
   * @param {boolean} refresh
   * @returns {Promise<string>}
   */
  async fetchArticle (slug, refresh) {
    const axios = await Helper.axios()
    const url = `${this.baseURL}/article/${slug}?refresh=${refresh}`
    console.info("url: " + url)
    const response = await axios.get(url)
    // console.info("html: " + response.data)
    return response.data
  }

  /**
   * 
   * @param {string} slug 
   * @param {boolean} refresh
   * @returns {Promise<string>}
   */
  async fetchRelated (slug, refresh) {
    const axios = await Helper.axios()
    const url = `${this.baseURL}/related/${slug}?refresh=${refresh}`
    console.info("url: " + url)
    const response = await axios.get(url)
    // console.info("html: " + response.data)
    return response.data
  }
}

export default Docpress