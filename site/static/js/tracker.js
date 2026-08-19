/**
 * @typedef Posthog
 * @property {function(string, any?):void} capture
 * @property {function():string} get_distinct_id
 * @property {function(string, any?):void} identify
 * @property {function(string, any):void} init
 */

    
// @ts-ignore
//const posthog = /** @type {Posthog} */ (globalThis.posthog);

class Tracker {
  static async capture(event, info) {
    console.info('sent event: ' + event + ' data: ' + JSON.stringify(info))
    Tracker.posthog.capture(event, info)
  }

  /**
   * 
   * @returns {Promise<void>}
   */
  static initialize () {
    return Promise.resolve()
  }

  /**
   * @returns {String}
   */
  static distinctID () {
    return Tracker.posthog.get_distinct_id()
  } 

  /**
   * 
   * @param {string} email 
   * @param {any} details
   * @returns {Promise<void>}
   */
  static async identify(email, details) {
    console.info('identifying user')
    const response = await Tracker.posthog.identify(
      email,  // Replace 'distinct_id' with your user's unique identifier
      details // optional: set additional person properties
    );
    console.info('identify response: ' + JSON.stringify(response, null, 2))
  }

  static async waitForInitialized () {
    if (Tracker.initialized) {
      return true
    }

    await /** @type {Promise<void>} */ (new Promise((resolve) => {
      Tracker.callbacks.push(() => {
        resolve()
      })
    }))
  }

  /**
   * @private
   * @param {number} time 
   * @returns {Promise<void>}
   */
  static sleep (time) {
    return new Promise((resolve) => {
      setTimeout(() => resolve(), time)
    })
  }
  
  /** 
   * @private
   * @type {Posthog}
   */
  static get posthog () {
    // @ts-ignore
    return window.posthog
  }
}

// @ts-ignore
window.Tracker = Tracker
Tracker.callbacks = []
//Tracker._posthog = undefined
Tracker.initialized = false
export default Tracker