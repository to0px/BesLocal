class Helper {
  constructor () {
    /** @type {any | undefined} */
    this.axiosModule = undefined
  }
  /**
   * 
   * @returns {Promise<any>}
   */
  async axios () {
    if (!this.axiosModule) {
      // @ts-ignore
      this.axiosModule = await import('https://cdn.jsdelivr.net/npm/axios/dist/esm/axios.min.js')
    }
    
    return this.axiosModule.default
  }

  /**
   * 
   * @param {number} time 
   * @returns {Promise<void>}
   */
  async sleep (time) {
    return new Promise ((resolve) => {
      setTimeout(() => {
        resolve()
      }, time)
    })
  }
}

const helper = new Helper()
export default helper