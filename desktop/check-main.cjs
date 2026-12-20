// Loads main.cjs for each app with a stand-in for Electron, so a start-up mistake
// (like using a setting before it is defined) fails CI instead of the installed app.
const Module = require('module');
const path = require('path');
const stub = new Proxy(function () {}, {
  get: (_t, key) => {
    if (key === Symbol.toPrimitive) return () => '';
    if (key === 'then') return () => stub; // never resolves, so app start-up code is not run
    if (key === 'getPath') return () => require('os').tmpdir();
    return stub;
  },
  apply: () => stub,
  construct: () => stub,
});
const load = Module._load;
Module._load = function (request, ...rest) {
  return request === 'electron' ? stub : load.call(this, request, ...rest);
};
for (const variant of ['region', 'funds']) {
  process.env.DEPED_APP_VARIANT = variant;
  const file = require.resolve(path.join(__dirname, 'main.cjs'));
  delete require.cache[file];
  require(file);
  console.log(`main.cjs loads for the ${variant} app`);
}
