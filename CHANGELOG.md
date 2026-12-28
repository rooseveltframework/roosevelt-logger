## 2.0.2

- Added a `style(color, text)` method for coloring a log or part of one, e.g. `logger.error(logger.style(['blue', 'bold'], 'text'))`. This makes `style` a reserved name for log types.
- Added support for arrays, e.g. `['red', 'bold']`, and hex colors, e.g. `#ff8800`, to the `color` param. Hex colors require Node 24.16+ or 26.1+.
- Added errors that suggest a fix for likely typos in params, e.g. `enabled` instead of `enable`.
- Improved load time from around 10ms to 2ms.
- Fixed log methods throwing when called without the logger, e.g. `promise.catch(logger.error)`.
- Fixed colors already in the text of a log being printed when colors are off, e.g. when output is piped.
- Fixed warnings and errors in a terminal having no color when stdout is redirected, e.g. `node app.js > log.txt`.
- Fixed some emoji, e.g. `🤦🏽‍♂`, not being recognized as a prefix.
- Fixed all logs being disabled when the `disable` param has an `undefined` entry and `NODE_ENV` isn't set.
- Updated dependencies.

## 2.0.1

- Changed the `prefix` param so that setting it to `true` or another non-string value uses the default prefix for the log type.
- Fixed a bug where the first two arguments of a log with a prefix would be printed with no space between them, e.g. `logger.error('Failed to load', 'config.json')` printed `❌  Failed to loadconfig.json`.
- Fixed a bug where changing one logger's `params` would also change the config of every other logger in the same process.
- Fixed a bug where giving a log method the same name as one of the logger's own properties or methods (e.g. `silent`) would break the logger. These names are now reserved and rejected with an error.
- Fixed a bug where setting `prefix` to `null` would use the default prefix instead of disabling it, as documented.
- Fixed a bug where a configured prefix with surrounding whitespace was not recognized when passed as the first argument to a log, so it was printed twice.
- Fixed a bug where calling `createLogMethod()` with no config would throw.
- Fixed a bug where logging a lone emoji with prefixes disabled printed a blank line.
- Fixed a trailing space from the end of every log.
- Updated dependencies.

## 2.0.0

- Breaking: Dropped Node 20 support.
- Breaking: `roosevelt-logger` is no longer based on Winston. Accordingly, removed the `winston`, `winstonInstance`, and `transports` properties from the logger instance. Logging is now toggled with the `silent` property, which `enableLogging()` and `disableLogging()` continue to set for you.
- Breaking: the `color` param now accepts the format names supported by `util.styleText` (the keys of `util.inspect.colors`) rather than those of `@colors/colors`. Most names are shared between the two, but a few differ, e.g. `brightRed` is now `redBright`. An unsupported color name falls back to the default color for the log type instead of crashing. Colors are now suppressed when the target stream is not a TTY, when `NO_COLOR` is set, or when `FORCE_COLOR` is set to `0`.
- Fixed a bug where log methods created with `createLogMethod()` ignored the `enablePrefix` param and never displayed their prefix.
- Fixed a bug where log methods created with `createLogMethod()` were written to the wrong place in the logger config.
- Fixed a bug where calling a log method with no arguments would print `undefined`.
- Updated dependencies.

## 1.0.1

- Fixed crash.

## 1.0.0

- Refactored the code.
- Updated dependencies.

## 0.2.3

- Dropped Node 10 and Node 12 support
- Updated various dependencies
  - Migrated colors to @colors/colors
- Migrated from Travis to GitHub Actions

## 0.2.2

- Fixed bug which caused whitespace at the end of a log to be removed.
- Better docs.
- CI improvements.
- Various dependencies bumped.

## 0.2.1

- Fixed bug where disabling prefix would chop off more than the prefix.
- CI improvements.
- Various dependencies bumped.

## 0.2.0

- Module fully refactored, including some breaking API changes, such as:
  - Changed to class-based instantiation:
    - Added `enableLogger()` and `disableLogger()` methods.
    - Added `enablePrefix()` and `disablePrefix()` methods.
    - Added `createLogMethod()` method.
  - Other smaller changes to the API as well. See README.

## 0.1.0

- Initial version.
