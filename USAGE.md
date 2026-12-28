## Install

First declare `roosevelt-logger` as a dependency in your app.

## Use

```js
const Logger = require('roosevelt-logger')
const logger = new Logger()

logger.log('some info')
// => some info

logger.warn('a warning')
// => ⚠️  a warning

logger.error('an error')
// => ❌  an error

logger.verbose('noisy log only displayed when verbose is enabled')
// =>

logger.log('✅', 'log prepended with a custom emoji or other string')
// => ✅  log prepended with a custom emoji or other string

logger.error(logger.style(['blue', 'bold'], 'an error that is bold and blue instead of red'))
// => ❌  an error that is bold and blue instead of red

logger.log(`a log with ${logger.style('green', 'some green')} in it`)
// => a log with some green in it
```

## Use with custom configs

```js
const Logger = require('roosevelt-logger')
const logger = new Logger({
  methods: {
    verbose: true, // enables verbose logging
    error: { color: ['red', 'bold'] }, // makes errors bold as well as red
    dbError: { // create custom error called dbError
      type: 'error',
      prefix: '🗄'
    }
  },
  params: {
    disable: ['SILENT_MODE'] // disable logging when process.env.SILENT_MODE is 'true'
  }
})

logger.log('some info')
// => some info

logger.warn('a warning')
// => ⚠️  a warning

logger.error('an error')
// => ❌  an error

logger.verbose('noisy log only displayed when verbose is enabled')
// => noisy log only displayed when verbose is enabled

logger.dbError('custom log for database errors')
// => 🗄  custom log for database errors
```

See "Configuration" for more info about how to configure `roosevelt-logger`.
