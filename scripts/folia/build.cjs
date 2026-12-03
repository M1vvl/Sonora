const {buildSync} = require('esbuild');
const path = require('node:path');
const fs = require('node:fs');
const outdir = path.resolve(__dirname, '../../ui/music/folia');
fs.mkdirSync(outdir, {recursive:true});
const result=buildSync({
  absWorkingDir: __dirname, entryPoints: ['mount.tsx'], outfile: path.join(outdir,'luminous.js'),
  bundle:true, minify:true, legalComments:'eof', target:'chrome130', format:'iife', globalName:'FoliaLuminous',
  metafile:true, define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}
});
buildSync({
  absWorkingDir:__dirname,entryPoints:['desktop.tsx'],outfile:path.join(outdir,'desktop.js'),
  bundle:true,minify:true,legalComments:'eof',target:'chrome130',format:'iife',
  define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}
});
const modules = [...new Set(Object.keys(result.metafile.inputs).filter(key=>key.startsWith('node_modules/')).map(key=>{
  const parts=key.split('/');
  return parts[1].startsWith('@') ? parts.slice(1,3).join('/') : parts[1];
}))];
const notices = modules.map(name => {
  const directory = path.join(__dirname,'node_modules',name);
  const license = fs.readdirSync(directory).find(file=>/^licen[cs]e(\.txt|\.md)?$/i.test(file));
  return name+'\n'+(license?fs.readFileSync(path.join(directory,license),'utf8'):require(path.join(directory,'package.json')).license);
});
fs.writeFileSync(path.join(outdir,'NOTICES.txt'),'Folia v0.7.26 (cc6226e464050a456a2913e062374f23d3844cc5) / Classic, Monet, Latent / chthollyphile and contributors / AGPL-3.0\nhttps://github.com/chthollyphile/folia-major\nSee LICENSE and corresponding-source.zip.\n\n'+notices.join('\n\n'));
const postcss = require('postcss');
const tailwind = require('@tailwindcss/postcss');
const input = '@import "tailwindcss" source(none);\n@source "./upstream/components";';
postcss([tailwind({base:__dirname, optimize:false})])
  .process(input,{from:path.join(__dirname,'utilities.css')})
  .then(({root})=>{
    const scope=postcss.atRule({name:'scope',params:'(.folia-shell)'});
    root.walkRules(rule=>{
      if(rule.selector.includes(':root') || rule.selector.includes(':host'))
        rule.selector=rule.selector.replace(/:root|:host/g,':scope');
    });
    for(const node of [...root.nodes]){
      if(node.type!=='comment' && node.name!=='property')scope.append(node);
    }
    root.append(scope);
    fs.writeFileSync(path.join(outdir,'utilities.css'),root.toString());
  });
