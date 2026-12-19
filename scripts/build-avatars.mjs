import fs from 'node:fs';
import ts from 'typescript';
const source = fs.readFileSync('lib/jelly-engine.ts','utf8') + '\nexport { SHAPES };';
const js = ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {SHAPES} = await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
fs.mkdirSync('frontend/avatars',{recursive:true});
for(const {role,parts,face} of SHAPES){
 const paths=parts.map(({poly,color})=>'<polygon stroke-linejoin="round" stroke-width=".055" stroke="'+color+'" fill="'+color+'" points="'+poly.map(p=>p.map(n=>n.toFixed(3)).join(',')).join(' ')+'"/>').join('');
 const eyes=[-1,1].map(sign=>'<circle cx="'+(face.x+sign*face.s*.62)+'" cy="'+face.y+'" r="'+face.s*.29+'" fill="#291c3c"/>').join('');
 fs.writeFileSync('frontend/avatars/'+role+'.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.45 -1.45 2.9 2.9">'+paths+eyes+'</svg>');
}
