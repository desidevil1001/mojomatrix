import fs from 'node:fs';

const content = fs.readFileSync('src/renderer/assets/index-Cy2sskZV.js', 'utf8');
console.log(content.slice(1767000, 1771000));
