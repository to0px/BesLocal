class Popup {
  static create (selector, content) {
    // @ts-ignore
    tippy(selector, {
      allowHTML: true,
      content: `<div class='popup content'>${content}</div>`,
      trigger: 'mouseenter focus'
      //trigger: 'click'
    });
  }

  static initializeGallery (selector) {
    if (!selector) {
      selector = '.gallery-image img'
    }
    const elements = document.querySelectorAll(selector)
    elements.forEach(image => {
      image.addEventListener('click', (e) => {
        const captionText = image.getAttribute('alt')
        const top = window.scrollY
        // const left = window.scrollY + (window.innerHeight / 4)
        // Clickable area to make the image disappear
        const clickAwayContainerDiv = document.createElement('div')
        clickAwayContainerDiv.style.setProperty('background-color', 'transparent')
        clickAwayContainerDiv.style.setProperty('height', '100%')
        clickAwayContainerDiv.style.setProperty('left', '0')
        clickAwayContainerDiv.style.setProperty('position', 'absolute')
        clickAwayContainerDiv.style.setProperty('top', top + 'px')
        clickAwayContainerDiv.style.setProperty('width', '100%')

        const imageContainerDiv = document.createElement('div')
        imageContainerDiv.style.setProperty('border-color', 'var(--primary-color-medium)')
        imageContainerDiv.style.setProperty('border-style', 'solid')
        imageContainerDiv.style.setProperty('border-radius', '20px')
        imageContainerDiv.style.setProperty('border-width', '3px')
        imageContainerDiv.style.setProperty('max-width', '66vw')
        imageContainerDiv.style.setProperty('overflow', 'hidden')
        imageContainerDiv.style.setProperty('position', 'relative')
        imageContainerDiv.style.setProperty('left', '16vw')
        imageContainerDiv.style.setProperty('top', '10vh')
        clickAwayContainerDiv.appendChild(imageContainerDiv)
        // imageContainerDiv.style.setProperty('height', '100%')
        const imageDiv = document.createElement('img')
        imageDiv.setAttribute('src', image.src)
        // imageDiv.style.setProperty('margin-bottom', 'auto')
        imageDiv.style.setProperty('margin-left', 'auto')
        imageDiv.style.setProperty('margin-right', 'auto')
        imageDiv.style.setProperty('text-align', 'center')
        imageDiv.style.setProperty('width', '100%')
        imageDiv.style.setProperty('max-height', '100%')
        imageContainerDiv.appendChild(imageDiv)

        if (captionText) {
          const captionDiv = document.createElement('div')
          captionDiv.style.setProperty('background-color', 'var(--primary-color-medium)')
          captionDiv.style.setProperty('color', 'white')
          captionDiv.style.setProperty('font-family', 'Poppins')
          captionDiv.style.setProperty('font-size', '20px')
          captionDiv.style.setProperty('font-weight', '600')
          captionDiv.style.setProperty('padding-bottom', '1vh')
          captionDiv.style.setProperty('padding-top', '1vh')
          captionDiv.style.setProperty('text-align', 'center')
          captionDiv.innerText = captionText
          imageContainerDiv.appendChild(captionDiv)
        }
        clickAwayContainerDiv.addEventListener('click', () => {
          document.body.removeChild(clickAwayContainerDiv)
        })
        document.body.appendChild(clickAwayContainerDiv)
        
      })
    })
  }
}

export default Popup