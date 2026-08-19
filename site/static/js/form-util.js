class FormUtil {
  /**
   * 
   * @param {string} errorID 
   */
  constructor(errorID) {
    this.errorID = errorID
  }

  /**
   * @returns {void}
   */
  clearErrors () {
    this.errorDiv().textContent = ''
    this.errorDiv().style.setProperty('display', 'none')
  }

  /**
   * 
   * @returns {HTMLElement}
   */
  errorDiv () {
    return /** @type {HTMLElement} */ (document.getElementById(this.errorID))
  }

  /**
   * 
   * @param {string} message 
   * @returns {void}
   */
  showError(message) {
    this.errorDiv().style.setProperty('display', 'block')
    this.errorDiv().textContent = message
  }

  /**
   * 
   * @param {string} field 
   * @param {string} friendlyName 
   * @returns {boolean}
   */
  validateRequired (field, friendlyName) {
    const value = this.value(field)
    if (!value || value.trim() === '') {
      this.showError(`${friendlyName} is required`)
      return false
    }
    return true
  }

  /**
   * 
   * @param {string} field 
   * @returns {string}
   */
  value (field) {
    return /** @type {HTMLInputElement} */ (document.getElementById(field)).value
  }
}

export default FormUtil