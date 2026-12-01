'use strict';

// En unidades exFAT de Windows, Node.js devuelve EISDIR en lugar de EINVAL
// cuando webpack/enhanced-resolve llama fs.readlink sobre archivos normales.
if (process.platform === 'win32') {
  const fs = require('node:fs');

  const normalizeErr = (err) => {
    if (err && err.code === 'EISDIR') {
      err.code = 'EINVAL';
    }
    return err;
  };

  const origReadlink = fs.readlink.bind(fs);
  fs.readlink = function patchedReadlink(path, options, callback) {
    if (typeof options === 'function') {
      callback = options;
      options = undefined;
    }
    const wrapped = (err, linkString) => callback(normalizeErr(err), linkString);
    return options !== undefined
      ? origReadlink(path, options, wrapped)
      : origReadlink(path, wrapped);
  };

  const origReadlinkSync = fs.readlinkSync.bind(fs);
  fs.readlinkSync = function patchedReadlinkSync(path, options) {
    try {
      return options !== undefined ? origReadlinkSync(path, options) : origReadlinkSync(path);
    } catch (err) {
      throw normalizeErr(err);
    }
  };

  if (fs.promises && typeof fs.promises.readlink === 'function') {
    const origPromisesReadlink = fs.promises.readlink.bind(fs.promises);
    fs.promises.readlink = async function patchedPromisesReadlink(path, options) {
      try {
        return await origPromisesReadlink(path, options);
      } catch (err) {
        throw normalizeErr(err);
      }
    };
  }
}
