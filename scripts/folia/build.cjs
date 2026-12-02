const {buildSync} = require('esbuild');
const path = require('node:path');
const fs = require('node:fs');
const outdir = path.resolve(__dirname, '../../ui/music/folia');
fs.mkdirSync(outdir, {recursive:true});
buildSync({
  absWorkingDir: __dirname, entryPoints: ['mount.tsx'], outfile: path.join(outdir,'luminous.js'),
  bundle:true, minify:true, legalComments:'eof', target:'chrome130', format:'iife', globalName:'FoliaLuminous',
  define:{'process.env.NODE_ENV':'"production"'}
});
const notices = ['react','react-dom','scheduler','framer-motion','motion-dom','motion-utils','tslib'].map(name => {
  const directory = path.join(__dirname,'node_modules',name);
  const license = fs.readdirSync(directory).find(file=>/^licen[cs]e(\.txt|\.md)?$/i.test(file));
  return name+'\n'+fs.readFileSync(path.join(directory,license),'utf8');
});
fs.writeFileSync(path.join(outdir,'NOTICES.txt'),'Folia Luminous / chthollyphile and contributors / AGPL-3.0\nhttps://github.com/chthollyphile/folia-major\nSee LICENSE and corresponding-source.zip.\n\n'+notices.join('\n\n'));