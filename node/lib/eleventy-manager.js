const crypto = require("crypto")
const DateTime = require('luxon').DateTime
const fs = require("fs")
const htmlmin = require('html-minifier')
const path = require('path')
const scrape = require('html-metadata')
const syntaxHighlight = require('@11ty/eleventy-plugin-syntaxhighlight')

// Helper function to escape HTML
const escape = (unsafe) => {
  return (unsafe === null) ? null :
    unsafe.replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
}

/**
 * Manages initializing Eleventy
 */
class EleventyManager {
  /**
   *
   * @param {import('@11ty/eleventy/src/UserConfig').default} eleventyConfig
   * @returns {any}
   */
  initialize (eleventyConfig) {
    this._configureMarkdown(eleventyConfig)

    eleventyConfig.addNunjucksAsyncFilter("linkPreview", this.linkPreview);

    eleventyConfig.setBrowserSyncConfig()

    // Disable automatic use of your .gitignore
    eleventyConfig.setUseGitIgnore(false)

    // Merge data instead of overriding
    eleventyConfig.setDataDeepMerge(true)

    // human readable date
    eleventyConfig.addFilter('readableDate', (dateObj) => {
      return DateTime.fromJSDate(dateObj, { zone: 'utc' }).toFormat(
        'dd LLL yyyy'
      )
    })

    // Syntax Highlighting for Code blocks
    eleventyConfig.addPlugin(syntaxHighlight)

    // Copy Static Files to /_Site
    eleventyConfig.addPassthroughCopy({
      './node_modules/alpinejs/dist/alpine.js': './static/js/alpine.js',
      './node_modules/prismjs/themes/prism-tomorrow.css': './static/css/prism-tomorrow.css',
      './site/conf/robots.txt': './robots.txt',
      './site/conf/sitemap.xml': './sitemap.xml'
    })

    // Copy CSS Files to /_site
    //eleventyConfig.addPassthroughCopy('./site/static/css/legal.css')

    // Copy Image Folder to /_site
    eleventyConfig.addPassthroughCopy('./site/static/image')

    // Copy Image Folder to /_site
    eleventyConfig.addPassthroughCopy('./site/static/js')

    eleventyConfig.addPassthroughCopy('./site/static/video')

    //eleventyConfig.addWatchTarget('./site/pages')

    // Copy favicon to route of /_site
    eleventyConfig.addPassthroughCopy('./site/favicon.ico')

    // Minify HTML
    eleventyConfig.addTransform('htmlmin', function (content, outputPath) {
      // Eleventy 1.0+: use this.inputPath and this.outputPath instead
      if (outputPath.endsWith('.html')) {
        const minified = htmlmin.minify(content, {
          collapseWhitespace: true,
          removeComments: true,
          useShortDoctype: true
        })
        return minified
      }

      return content
    })

    eleventyConfig.setInputDirectory('site')

    eleventyConfig.setIncludesDirectory('includes')

    eleventyConfig.setTemplateFormats("html,njk");

    // Pre-processor does not sem to do much
    // eleventyConfig.addPreprocessor("drafts", "html", function (context) {
    //   console.info('this: ' + JSON.stringify(context, null, 2))
    //   if (context.page.inputPath.startsWith('./site/pages')) {
    //     //console.info('path: ' + JSON.stringify(this.page))
    //     //const htmlFile = 
    //     context.page.outputPath = `/${context.page.fileSlug}`
    //   }
    // })

    // Example for how to use collections programmatically
    // const blogPosts = []
    // eleventyConfig.addCollection("blog2", function (collectionsApi) {
    //   return collectionsApi.getFilteredByTag('blog').filter(function (item) {
    //     console.info('found blog: ' + item.data.author + ' title: ' + item.data.title + ' summary: ' + item.data.summary)
    //     // Side-step tags and do your own filtering
    //     return "myCustomDataKey" in item.data;
    //   });
    // });

    // Changing output path using a transform does not do anything
    // eleventyConfig.addTransform('remove-pages', async function (content) {
    //   console.info('input: ', this.page.inputPath)
    //   if (this.page.inputPath.startsWith('./site/pages')) {
    //     console.info('path: ' + JSON.stringify(this.page))
    //     //const htmlFile = 
    //     this.page.outputPath = `./_site/${this.page.fileSlug}/index.html`
    //   }
    //   return content
    // })

    
    // URL transform does not seem to do anything
    // eleventyConfig.addUrlTransform((url) => {
    //   const eleventyURL = /** @type {EleventyURL} */ (url)
    //   console.info('url transform called', JSON.stringify(url))

    //   let transformedURL = eleventyURL.url 
    //   if (eleventyURL.url.startsWith('/pages')) {
    //     transformedURL = '/about'
    //   }
    //   return transformedURL
    // })
    
    //eleventyConfig.t
    // // Let Eleventy transform HTML files as nunjucks
    // // So that we can use .html instead of .njk
    return {
      // dir: {
      //   includes: 'includes',
      //   input: 'site'
      // },
      htmlTemplateEngine: 'njk'
    }
  }


  linkPreview (link, callback) {
    console.info('link preview called')
    // Helper function to format links
    // @see https://jefago.medium.com/rich-link-previews-in-eleventy-c6f573f8d977
    const format = (metadata) => {
      let domain = link.replace(/^http[s]?:\/\/([^\/]+).*$/i, '$1');
      let title = escape((metadata.openGraph ? metadata.openGraph.title : null) || metadata.general.title || "");
      let author = escape(((metadata.jsonLd && metadata.jsonLd.author) ? metadata.jsonLd.author.name : null) || "");
      let image = escape((metadata.openGraph && metadata.openGraph.image) ? (Array.isArray(metadata.openGraph.image) ? metadata.openGraph.image[0].url : metadata.openGraph.image.url) : null);
      let description = escape(((metadata.openGraph ? metadata.openGraph.description : "") || metadata.general.description || "").trim());

      if (description.length > 140) {
        // @ts-ignore
        description = description.replace(/^(.{0,140})\s.*$/s, '$1') + '…';
      }
      return  `<p class="lp"><a class="lp-img" href="${link}">` +
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 67.733 67.733"><path fill="#d0d0d0" d="M0 0h67.733v67.733H0z"/><path fill="#fff" d="M33.867 13.547a20.32 20.32 0 00-20.32 20.32 20.32 20.32 0 0020.32 20.32 20.32 20.32 0 0020.32-20.32H50.8A16.933 16.933 0 0133.867 50.8a16.933 16.933 0 01-16.934-16.933 16.933 16.933 0 0116.934-16.934z"/><path fill="#fff" d="M26.383 36.361l4.99 4.99 19.955-19.957 4.99 4.99V11.415H41.35l4.99 4.99L26.382 36.36"/></svg>' +
        (image ? `<img src="data:image/png;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" data-src="${image}" alt="${title}">` : '') +
        //          Use the below line without lazy loading
        //          (image ? `<img src="${image}" alt="${title}">` : '') +
        `</a><a class="lp-met" href="${link}"><strong class="lp-ttl">${title}<br></strong><em class="lp-dsc">${description}</em>` +
        (author ? `<span class="lp-by">${author}</span>` : ``)+
        `<span class="lp-dom">${domain}</span></a></p>`.replace(/[\n\r]/g, ' ');
    }

    // Hash the link URL (using SHA1) and create a file name from it
    let hash = crypto.createHash('sha1').update(link).digest('hex');
    let file = path.join('_links', `${hash}.json`);

    if (fs.existsSync(file)) {
      // File with cached metadata exists
      console.log(`[linkPreview] Using persisted data for link ${link}.`);
      fs.readFile(file, (err, data) => {
        if (err) callback("Reading persisted metadata failed", `<div style="color:#ff0000; font-weight:bold">ERROR: Reading persisted metadata failed</div>`);
        // Parse file as JSON, pass it to the format function to format the link
        callback(null, format(JSON.parse(data.toString('utf-8'))));
      });
    } else {
      // No cached metadata exists
      console.log(`[linkPreview] No persisted data for ${link}, scraping.`);
      scrape(link)
        .then((metadata => {
          if (!metadata) callback ("No metadata", `<div style="color:#ff0000; font-weight:bold">ERROR: Did not receive metadata</div>`);
          // First, store the metadata returned by scrape in the file
          fs.writeFile(file, JSON.stringify(metadata, null, 2), (err) => { /* Ignore errors, worst case we parse the link again */ });
          // Then, format the link
          callback(null, format(metadata));})
        )
        .catch((err) => console.error(`No metadata for ${link}`))
    }
    console.info('writing link preview')
  }


  /**
   * @param {import('@11ty/eleventy/src/UserConfig').default} eleventyConfig
   * @returns {void}
   */
  _configureMarkdown (eleventyConfig) {
    console.info('Configure markdown')

    const options = {
      html: true
    }
    const markdown = require('markdown-it')(options)

    eleventyConfig.setLibrary('md', markdown)
  }

  /**
   * Escape special characters in the given string of text.
   * @param {string} s
   * @returns {string}
   */
  _escapeHTML (s) {
    const matchHtmlRegExp = /["'&<>]/
    const str = '' + s
    const match = matchHtmlRegExp.exec(str)

    if (!match) {
      return str
    }

    let escape
    let html = ''
    let index = 0
    let lastIndex = 0

    for (index = match.index; index < str.length; index++) {
      switch (str.charCodeAt(index)) {
        case 34: // "
          escape = '&quot;'
          break
        case 38: // &
          escape = '&amp;'
          break
        case 39: // '
          escape = '&#39;'
          break
        case 60: // <
          escape = '&lt;'
          break
        case 62: // >
          escape = '&gt;'
          break
        default:
          continue
      }

      if (lastIndex !== index) {
        html += str.substring(lastIndex, index)
      }

      lastIndex = index + 1
      html += escape
    }

    return lastIndex !== index
      ? html + str.substring(lastIndex, index)
      : html
  }
}

module.exports = EleventyManager
