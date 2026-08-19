/**
 * @callback OnCloseCallback
 * @param {string} buttonID
 * @returns {void}
 */
class Dialog {
  /**
   * 
   * @param {string} id 
   */
  constructor (id) {
    this.id = id
    this.dialog = /** @type {HTMLElement} */ (document.getElementById(id))
    this.eventListener = (e) => { this.hide(e) }
    /** @type {OnCloseCallback | undefined} */
    this.onCloseCallback = undefined
    // this.height = this.dialog.offsetHeight
    // this.width = this.dialog.offsetWidth
    this.initialize()
  }

  background () {
    return /** @type {HTMLElement} */ (document.getElementById('layout'))
  }

  /**
   * 
   * @param {string} button 
   * @returns {void}
   */
  clicked (button) {
    if (this.onCloseCallback) {
      this.onCloseCallback(button)
    }
  }

  /**
   * @param {OnCloseCallback} callback
   * @returns {Dialog}
   */
  onClose (callback) {
    this.onCloseCallback = callback
    return this
  }

  /**
   * 
   * @param {Event} [e]
   */
  hide (e) {
    if (e) {
      e.stopPropagation()
      e.preventDefault()
    }

    this.background().removeEventListener('click', this.eventListener)
    this.dialog.style.setProperty('display', 'none')
    this.background().style.setProperty('filter', 'none')
    console.info('hiding filter')
    
  }

  initialize () {
    // We start off with the alert invisible so we can figure out the height and width
    // Once we have that, we set it hidden with no size or space
    this.dialog.style.setProperty('visibility', 'visible')
    this.dialog.style.setProperty('display', 'none')
    return this
  }

  /**
   * 
   * @param {Event} [e] 
   */
  show (e) {
    if (e) {
      e.stopPropagation()
    }

    console.info('setting filter')
    this.background().style.setProperty('filter', 'grayscale(100%) blur(7px)')
    this.background().addEventListener('click', this.eventListener)
    // console.info('height: ' + dialog.innerHeight + ' left: ' + left)
    this.dialog.style.setProperty('visibility', 'visible')
    this.dialog.style.setProperty('display', 'block')
    
    const height = this.dialog.offsetHeight
    const width = this.dialog.offsetWidth
    const left = (window.innerWidth / 2) - (width / 2)
    const top = (window.innerHeight / 2) - (height / 2)
    
    this.dialog.style.setProperty('position', 'fixed')
    this.dialog.style.setProperty('left', left + 'px')
    this.dialog.style.setProperty('top', top + 'px')
  }
}

export default Dialog