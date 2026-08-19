import helper from './helper.js'
import Tracker from './tracker.js'

class API {
  /**
   * @typedef LeadDetails
   * @property {string} company
   * @property {string} email
   * @property {string} firstName
   * @property {string} lastName
   * @property {string} message
   * @property {string} name
   * @property {string} phone
   * @property {'DEMO' | 'NEWSLETTER' | 'NOT_SET' | 'QUOTE' | 'TRIAL'} request
   * @property {string} title
   * 
   * @param {LeadDetails} details
   * @returns {Promise<void>}
   */
  static async createLead (details) {
    // First we identify our user
    await Tracker.identify(details.email, {})

    const url = API._baseURL() + '/utils-server/lead'
    const axios = await helper.axios()

    const provider = details.request === 'NEWSLETTER' ? 'mailchimp' : 'NOT_SET'
    const payload = {
      companyCTA: details.company,
      distinctID: Tracker.distinctID(),
      emailNameCTA: details.email,
      firstNameCTA: details.firstName,
      lastNameCTA: details.lastName,
      messageCTA: details.message,
      nameCTA: details.name,
      phoneCTA: details.phone,
      providers: provider,
      referrer: document.referrer,
      request: details.request,
      titleCTA: details.title
    }
    console.info('sending data for lead: ' + JSON.stringify(payload))
    try {
      await axios.post(url, payload)

      // Send conversation to Google Ads
      gtag('event', 'conversion_event_submit_lead_form', {
        request: requestType
      })

      fbq('init', '949583571077663', {
        em: email.details.emails,
        fn: details.firstName,
        ln: details.lastName
      });

      // Send data to LinkedIn
      try {
        lintrk("setUserData", { email: details.email })
      } catch (e) {
        console.error('Error sending data to LinkedIn')
      }
    } catch (e) {
      console.error('could not submit lead!')
    }
    //console.info(JSON.stringify(response.data))
  }


  /**
   * @typedef UserInfo
   * @property {'SUBSCRIBED' | 'UNSUBCRIBED'} newsletter
   * 
   * @returns {Promise<UserInfo>}
   */
  static async userInfo () {
    const url = `${API._baseURL()}/utils-server/user/${Tracker.distinctID()}`
    const axios = await helper.axios()

    // console.info('get tinguser info')
    const response = await axios.get(url)
    //console.info('get user info: ' + JSON.stringify(response.data, null, 2))
    return response.data
  }

  static async unsubscribe (email) {
    const url = `${API._baseURL()}/utils-server/unsubscribe/${email}`
    const axios = await helper.axios()

    console.info('unsubscribing email: ' + email)
    await axios.get(url)
  }
  
  /**
   * 
   * @param {string} email 
   * @returns {Promise<string | undefined>}
   */
  static async validateEmail (email) {
    const url = `${API._baseURL()}/utils-server/debounce?email=${email}`
    const axios = await helper.axios()
    const response = await axios.get(url)
    console.info('email validation response: ' + JSON.stringify(response.data, null, 2))
    if (response.data.valid) {
      return undefined
    } else {
      return response.data.message
    }
  }

  /**
   * @private
   * @returns {string}
   */
  static _baseURL () {
    if (window.location.href.includes('localhost')) {
      return 'http://localhost:3001'
    } else {
      return 'https://api.bespoken.ai'
    }
  }
}

export default API