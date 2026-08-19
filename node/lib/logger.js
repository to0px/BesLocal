const _ = require('lodash')
const Chalk = require('chalk')
const Moment = require('moment')

// If we are running inside jest (i.e., we are using the Bespoken CLI), set logs to silent
if (process.env.JEST_WORKER_ID) {
  process.env.SILENT = 'true'
}

/** @type {LoggerOptions} */
let Configuration = {
  destination: 'CONSOLE'
}

let FileBuffer = Buffer.alloc(0)

/**
 * Utility for loggin debug information
 */
class Logger {

  static configureIO () {
    const loggerDirectory = process.env.LOGGER_DIR
    if (loggerDirectory && !Logger.loggerFile) {
      console.info('configuring logger dir output: ' + loggerDirectory)
      const path = require('path')
      const fs = require('fs')
      
      //const loggerDir = path.dirname(loggerFileDestination)
      if (!fs.existsSync(loggerDirectory)) {
        fs.mkdirSync(loggerDirectory)
      }

      const loggerFile = `${loggerDirectory}/out-${Moment.utc().format('YYYY-MM-DDTHH-mm-ss')}.log`
      if (fs.existsSync(loggerFile)) {
        fs.unlinkSync(loggerFile)
      }

      fs.writeFileSync(loggerFile, Buffer.alloc(0))
      Logger.loggerFile = loggerFile
    }
  }
  /**
   * 
   * @param {LoggerOptions} options 
   * @returns {void}
   */
  static configure (options) {
    Configuration = options
  }

  /**
   * @param {string} name
   * @returns {Logger}
   */
  static create (name) {
    return new Logger(name)
  }

  /**
   * If the logger is writing to a file, delete the file
   * @returns {Promise<void>}
   */
  static async erase () {
    FileBuffer = Buffer.alloc(0)
  }

  /**
   * 
   * @returns {Promise<string>}
   */
  static async flush () {
    return new Promise ((resolve) => {
      if (Configuration.destination === 'FILE') {
        const path = /** @type {string} */ (Configuration.path)
        const dir = require('path').dirname(path)
        require('fs').access(dir, (error) => {
          if (error) {
            require('fs').mkdirSync(dir, { recursive: true })
          }
  
          require('fs').appendFile(path, FileBuffer, () => {
            resolve(FileBuffer.toString())
            FileBuffer = Buffer.alloc(0)
          })
        })
        return
      }
    })
  }

  /**
   * @param {string} [name]
   * @returns {Logger}
   */
  static logger (name = 'DFLT') {
    return new Logger(name)
  }

  /**
   *
   * @param {string} name
   * @param {Object<string, any>} [context]
   */
  constructor (name, context) {
    this.name = _.toUpper(name)
    /** @type {Object.<string, number>} */
    this.timers = {}

    /** @private @type {Object<string, any> | undefined} */
    this._context = context
  }

  /**
   * 
   * @param {string} s 
   */
  append (s) {
    this._write('INFO', s)
  }

  /**
   * If debug is enabled, writes the specified file
   * @param {string} fileName
   * @param {Buffer} buffer
   * @returns {Promise<void>}
   */
  async appendFile (fileName, buffer) {
    if (this.isDebugEnabled()) {
      return require('fs').appendFileSync(fileName, buffer)
    }
  }

  /**
   * @param {boolean} condition
   * @param {string} description
   * @returns {void}
   */
  assert (condition, description) {
    if (!condition) {
      throw new Error(description)
    }
  }

  /**
   * @param {Object<string, any>} context
   * @returns {Logger}
   */
  child (context) {
    return new Logger(this.name, context)
  }

  /**
   * @param {string} key
   * @param {string} value
   * @returns {Logger}
   */
  context (key, value) {
    return new Logger(this.name, { key: value})
  }

  /**
   * @param {any[]} log
   * @returns {void}
   */
  debug (...log) {
    if (!process.env.SILENT && (process.env.DEBUG || process.env.TRACE)) {
      this.log('DEBUG', Chalk.rgb(255, 102, 0), log)
    }
  }

  /**
   * If debug is enabled, writes the specified file
   * @param {string} fileName
   * @param {Buffer} buffer
   * @returns {Promise<void>}
   */
  async debugFile (fileName, buffer) {
    if (this.isDebugEnabled()) {
      if (!require('fs').existsSync(fileName)) {
        const dir = fileName.split('/')
        dir.pop()
        require('fs').mkdirSync(dir.join('/'), { recursive: true })
      }
      return require('fs').writeFileSync(fileName, buffer)
    }
  }

  /**
   * @returns {boolean}
   */
  isDebugEnabled () {
    return process.env.SILENT === undefined && (process.env.DEBUG !== undefined || process.env.TRACE !== undefined)
  }

  /**
   * @param {any[]} log
   * @returns {void}
   */
  trace (...log) {
    if (!process.env.SILENT && process.env.TRACE) {
      this.log('TRACE', Chalk.yellow, log)
    }
  }

  /**
   * @param {any[]} log
   * @returns {void}
   */
  error (...log) {
    this.log('ERROR', Chalk.red, log)
  }

  /**
   * @param {any[]} log
   * @returns {void}
   */
  info (...log) {
    if (!process.env.SILENT) {
      this.log('INFO', Chalk.cyan, log)
    }
  }

  /**
   * @private
   * @param {string} level
   * @param {Chalk.Chalk} color
   * @param {any[]} logs
   * @param {boolean} [newLine = true]
   * @returns {void}
   */
  log (level, color, logs, newLine = true) {
    const local = Moment().format('HH:mm:ss.SSS') // today (local time)
    let contextString = ''
    if (this._context) {
      for (const key of Object.keys(this._context)) {
        contextString += `${key}: ${this._context[key]}`
      }
      contextString += ' '
    }
    let combinedLog = ''
    for (const log of logs) {
      const stack = /** @type {any} */ (log)?.stack
      if (combinedLog.length > 0) {
        combinedLog += ' '
      }
      if (stack) {
        combinedLog += stack
      } else if (_.isString(log)) {
        combinedLog += log
      // @ts-ignore
      } else if (log?.toString) {
        // @ts-ignore
        const toString = log.toString()
        if (toString === '[object Object]') {
          combinedLog += JSON.stringify(log)
        } else {
          combinedLog += toString
        }
      } else if (_.isObjectLike(log)) {
        combinedLog += JSON.stringify(log)
      } else {
        combinedLog += log
      }
    }

    if (process.env.LOGGER_FILE) {
      Logger.configureIO()
      const s = `${_.padEnd(level, 5)} ${local} ${_.padEnd(this.name, 7)} ${contextString}${combinedLog}\n`
      require('fs').appendFile(process.env.LOGGER_FILE, s, () => {
        
      })
    }

    if (Configuration.destination === 'FILE') {
      this._write(level, `${_.padEnd(level, 5)} ${local} ${_.padEnd(this.name, 7)} ${contextString}${combinedLog}${newLine ? '\n' : ''}`)
    } else {
      this._write(level, `${color(_.padEnd(level, 5))} ${local} ${Chalk.magenta(_.padEnd(this.name, 7))} ${contextString}${color(combinedLog)}${newLine ? '\n' : ''}`)
    }
    
  }

  /**
   * @param {string} s
   * @returns {LogStream}
   */
  stream (s) {
    this.log('INFO', Chalk.cyan, [s], false)
    return new LogStream()
  }

  /**
   * @param {string} name
   * @returns {void}
   */
  time (name) {
    this.timers[name] = Date.now()
  }

  /**
   *
   * @param {string} name
   * @param {number} [warningThreshold]
   * @returns {number}
   */
  timeEnd (name, warningThreshold = 1000) {
    const endTime = Date.now()
    if (name in this.timers) {
      const startTime = this.timers[name]
      const totalTime = endTime - startTime
      if (totalTime > warningThreshold) {
        this.warn(`${name} ${totalTime} ms`)
      } else {
        this.trace(`${name} ${totalTime} ms`)
      }
      delete this.timers[name]
      return totalTime
    } else {
      this.info(`No match for timer: ${name}`)
      return -1
    }
  }

  /**
   * @param {any[]} log
   * @returns {void}
   */
  warn (...log) {
    this.log('WARN', Chalk.yellow, log)
  }

  /**
   * @returns {boolean}
   */
  _isBrowser () {
    // @ts-ignore
    return global.window !== undefined
  }

  /**
   * @private
   * @param {string} level
   * @param {string} s
   * @returns {Promise<void>}
   */
  async _write (level, s) {
    return new Promise((resolve) => {
      if (Configuration.destination === 'FILE') {
        FileBuffer = Buffer.concat([FileBuffer, Buffer.from(s)])
        return
      }

      if (!this._isBrowser() || process.env.NODE_ENV === 'test') {
        process.stdout.write(s, 'utf-8', (error) => {
          if (error) {
            console.error('Error flushing data: ' + error)
          }
          resolve()
        })
      } else {
        if (level === 'INFO') {
          console.info(s)
        } else if (level === 'ERROR') {
          console.error(s)
        } else {
          console.debug(s)
        }
      }
    })
  }
}

class LogStream {
  /**
   * 
   * @param {string} s
   * @returns {void}
   */
  append (s) {
    process.stdout.write(s)
  }

  end () {
    process.stdout.write('\n')
  }
}
/**
 * @typedef LoggerOptions
 * @property {('CONSOLE' | 'FILE')} destination
 * @property {string} [path]
 */

if (process.env.SILENT) {
  console.timeEnd = () => { }
}

Logger.loggerFile = undefined
module.exports = Logger.create
