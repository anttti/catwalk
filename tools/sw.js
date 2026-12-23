// Writes the file list and a version (a hash of their contents) into sw.js.
// Players only get an update when that version changes, so --check fails if it is out of date.
// Usage: node tools/sw.js [--check]
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), sw = path.join(root, 'sw.js');
const dir = (d, ext) => fs.readdirSync(path.join(root, d)).filter(f => ext.test(f)).sort().map(f => d + '/' + f);
const files = ['index.html', 'manifest.webmanifest', ...dir('css', /\.css$/), ...dir('fonts', /\.woff2$/), ...dir('icons', /\.png$/), ...dir('js', /\.js$/)];
const old = fs.readFileSync(sw, 'utf8'), h = require('crypto').createHash('sha256');
const list = `const FILES = ${JSON.stringify(['./', ...files])};`, body = old.replace(/^const FILES = .*$/m, list);
h.update(body.replace(/^const VERSION = .*$/m, '')); files.forEach(f => h.update(f).update(fs.readFileSync(path.join(root, f))));
const now = body.replace(/^const VERSION = .*$/m, `const VERSION = '${h.digest('hex').slice(0, 10)}';`);
if (process.argv[2] !== '--check') { fs.writeFileSync(sw, now); console.log('sw.js updated,', files.length, 'files'); }
else if (now !== old) { console.log('sw.js is out of date: run `npm run sw`'); process.exitCode = 1; }
else console.log('sw.js ok');
