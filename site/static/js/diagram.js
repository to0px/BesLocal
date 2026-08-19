const LINE_HEIGHT = 30
const STROKE_WIDTH = 3
const STROKE_COLOR = 'var(--primary-color-medium)'

/**
 * @typedef DiagramSettings
 * @property {string} [backgroundColor]
 * @property {string} [color]
 * @property {number} columns
 * @property {boolean} [inverted]
 * @property {string} parentSelector
 * @property {number} rows
 * 
 * @typedef BoxSettings
 * @property {string} [backgroundColor]
 * @property {string} [color]
 * @property {number} [colSpan]
 * @property {string} [height]
 * @property {string} [iconURL]
 * @property {number} [rowSpan]
 * @property {string} title
 
 * 
 * @typedef TextSettings
 * @property {number} [colSpan]
 * @property {number} height
 * @property {string} text
 * @property {number} width
 * 
 * @typedef ConnectionOptions
 * @property {'BOTTOM' | 'TOP'} position
 * 
 * @typedef Position
 * @property {number} x
 * @property {number} y
 */
class Diagram {
  /**
   * 
   * @param {DiagramSettings} settings
   */
  constructor (settings) {
    this.settings = settings
    this.connections = []
    this.diagramDiv = document.createElement('div')
    this.diagramDiv.setAttribute('class', `grid grid-cols-${settings.columns} gap-4`)
    this.diagramDiv.style.setProperty('grid-template-columns', `repeat(${settings.columns}, minmax(0, 1fr))`)
    this._mainElement().appendChild(this.diagramDiv)
    this.initialize()
  }

  /**
   * @private
   * @returns {void}
   */
  initialize() {
    let timeout
    window.addEventListener('resize', () => {
       // clear the timeout
      clearTimeout(timeout)
      // start timing for event "completion"
      // Need to wait for the resize calls to stop before we do anything
      timeout = setTimeout(() => {
        console.info('resized')
        const connectors = document.querySelectorAll(`#${this.settings.parentSelector} .connector`)
        for (const connector of connectors) {
          connector.remove()
        }

        const connections = this.connections.map(o => o)
        this.connections = []
        
        for (const connection of connections) {
           this.connect(connection.element1, connection.element2, connection.options)
           //console.info('connector: ' + connection[.tagName)
        }
        console.info('resized done')
      }, 100)
      
    })
  }

  /**
   * 
   * @param {BoxSettings} settings 
   * @returns {HTMLDivElement}
   */
  box (settings) {
    const strokeColor = this._strokeColor()
    const boxDiv = document.createElement('div')
    //svg.style.setProperty('align-items', 'center')
    boxDiv.style.setProperty('background-color', settings.backgroundColor || this.settings.backgroundColor || 'white')
    boxDiv.style.setProperty('border-radius', '10px')
    if (this.settings.inverted) {
      boxDiv.style.setProperty('border-color', strokeColor)
      boxDiv.style.setProperty('border-width', '3px')  
    }

    if (settings.colSpan) {
      boxDiv.style.setProperty('grid-column', `span ${settings.colSpan} / span ${settings.colSpan}`)    
    }
    boxDiv.style.setProperty('display', 'flex')
    boxDiv.style.setProperty('flex-direction', 'column')
    boxDiv.style.setProperty('min-height', settings.height || '10vh')
    boxDiv.style.setProperty('justify-content', 'center')
    if (settings.rowSpan) {
      boxDiv.style.setProperty('grid-row', `span ${settings.rowSpan} / span ${settings.rowSpan}`)    
    }
    //boxDiv.style.setProperty('width', '25px')
    this._append(boxDiv)

    const text = document.createElement('div')
    text.style.setProperty('background-color', 'transparent')
    text.style.setProperty('color', settings.color || this.settings.color || 'var(--primary-color-medium)')
    text.style.setProperty('font-family', 'Poppins')
    text.style.setProperty('font-size', '14pt')
    text.style.setProperty('font-weight', '600')
    text.style.setProperty('padding-left', '5px')
    text.style.setProperty('padding-right', '5px')
    text.style.setProperty('text-align', 'center')
    text.style.setProperty('text-wrap', 'wrap')
    text.style.setProperty('word-wrap', 'break-word')
    text.style.setProperty('width', '100%')
    text.textContent = settings.title
    boxDiv.appendChild(text) 

    if (settings.iconURL) {
      const iconDiv = document.createElement('div')
      iconDiv.style.setProperty('background-color', 'transparent')
      iconDiv.style.setProperty('width', '100%')
      const iconImage = document.createElement('img')
      iconImage.setAttribute('src', settings.iconURL)
      iconImage.style.setProperty('margin-left', 'auto')
      iconImage.style.setProperty('margin-right', 'auto')
      iconImage.style.setProperty('height', '75px')
      iconDiv.appendChild(iconImage)
      boxDiv.appendChild(iconDiv) 
    }
    
    return boxDiv
  }
  
  /**
   * @param {HTMLDivElement} element1
   * @param {HTMLDivElement} element2
   * @param {ConnectionOptions} [options]
   * @returns {void}
   */ 
  connect (element1, element2, options) {
    this.connections.push(new Connection(element1, element2, options))
    
    if (options?.position === 'BOTTOM') {
      this._connectBottom(element1, element2)
    } else {
      this._connectTop(element1, element2)
    }
  }

  /**
   * 
   * @param {TextSettings} settings 
   * @returns {HTMLDivElement}
   */
  text (settings) {
    const text = document.createElement('div')
    text.style.setProperty('background-color', 'transparent')
    text.style.setProperty('color', this.settings.inverted ? 'white' : 'var(--primary-color-medium)')
    if (settings.colSpan) {
      text.style.setProperty('grid-column', `span ${settings.colSpan} / span ${settings.colSpan}`)    
    }
    text.style.setProperty('font-family', 'Poppins')
    text.style.setProperty('font-size', '14pt')
    text.style.setProperty('font-weight', 'bold')
    text.style.setProperty('height', settings.height + 'px')
    text.style.setProperty('text-align', 'center')
    //text.style.setProperty('width', settings.width + 'px')
    text.textContent = settings.text
    this._append(text) 
    return text
  }

  /**
   * @typedef SpacerSettings
   * @property {string} height
   * 
   * @param {SpacerSettings} settings
   * @returns 
   */
  spacer (settings) {
    const spacer = document.createElement('div')
    spacer.style.setProperty('background-color', 'transparent')
    spacer.style.setProperty('color', this.settings.inverted ? 'white' : 'var(--primary-color-medium)')
    spacer.style.setProperty('grid-column', `span ${this.settings.columns} / span ${this.settings.columns}`) 
    spacer.style.setProperty('min-height', settings.height)
    this._append(spacer)  
    return spacer  
  }

  /**
   * @private
   * @param {HTMLElement} element 
   */
  _append(element) {
    this.diagramDiv.appendChild(element)
  }
  /**
   * @private
   * @param {HTMLElement} element1
   * @param {HTMLElement} element2
   * @returns {void}
   */ 
  _connectBottom (element1, element2) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.style.setProperty('margin-left', '0px')
    svg.style.setProperty('position', 'absolute')
    svg.setAttribute('class', 'connector')

    svg.style.setProperty('left', element1.offsetLeft + '')
    svg.style.setProperty('top', (element1.offsetTop + element1.offsetHeight) + '')
    svg.style.setProperty('width', ((element2.offsetLeft + element2.offsetWidth) - element1.offsetLeft) + '')

    const lineWidth = element2.offsetLeft - element1.offsetLeft
    //console.info('x: ' + element1Position.y)
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', `M${element1.offsetWidth / 2},0 
      l0,${LINE_HEIGHT - STROKE_WIDTH} 
      l${lineWidth},0
      l0,${-1 * (LINE_HEIGHT - STROKE_WIDTH)}`)
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', this._strokeColor())
    path.setAttribute('stroke-width', STROKE_WIDTH + '')
    svg.appendChild(path)  

    this._mainElement().appendChild(svg)
    //console.info('connecting: ' + mainElement)
  }

  /**
   * @private
   * @param {HTMLElement} element1
   * @param {HTMLElement} element2
   * @returns {void}
   */ 
  _connectTop (element1, element2) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.style.setProperty('margin-left', '0px')
    svg.style.setProperty('position', 'absolute')
    svg.setAttribute('class', 'connector')

    svg.style.setProperty('left', element1.offsetLeft + '')
    svg.style.setProperty('top', (element1.offsetTop - LINE_HEIGHT) + '')
    svg.style.setProperty('width', ((element2.offsetLeft + element2.offsetWidth) - element1.offsetLeft) + '')

    const lineWidth = element2.offsetLeft - element1.offsetLeft
    //console.info('x: ' + element1Position.y)
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', `M${element1.offsetWidth / 2},${LINE_HEIGHT} 
      l0,${-1 * (LINE_HEIGHT - STROKE_WIDTH)} 
      l${lineWidth},0
      l0,${(LINE_HEIGHT - STROKE_WIDTH)}`)
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', this._strokeColor())
    path.setAttribute('stroke-width', STROKE_WIDTH + '')
    svg.appendChild(path)  

    this._mainElement().appendChild(svg)
    //console.info('connecting: ' + mainElement)
  }

  /**
   * @private
   * @returns {SVGElement}
   */
  _mainElement () {
    const mainElement = document.getElementById(this.settings.parentSelector)
    return /** @type {any} */ (mainElement)
  }

  /**
   * @private
   * @returns {string}
   */
  _strokeColor () {
    return this.settings.inverted ? 'white' : 
      this.settings.backgroundColor || STROKE_COLOR
  }
}

class Connection {
  /**
   * 
   * @param {HTMLDivElement} element1 
   * @param {HTMLDivElement} element2 
   * @param {ConnectionOptions} [options]
   */
  constructor (element1, element2, options) {
    this.element1 = element1
    this.element2 = element2
    this.options = options
  }
}

export default Diagram