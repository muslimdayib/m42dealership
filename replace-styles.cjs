const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = dir + '/' + file;
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) { 
      results = results.concat(walk(file));
    } else { 
      if (file.endsWith('.tsx') || file.endsWith('.ts')) {
        results.push(file);
      }
    }
  });
  return results;
}

const files = walk('./src');
files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let newContent = content
    .replace(/font-display/g, 'tracking-tight')
    .replace(/text-gold/g, 'text-primary')
    .replace(/bg-gradient-gold/g, 'bg-primary')
    .replace(/shadow-gold/g, 'shadow-sm')
    .replace(/shadow-elegant/g, 'shadow-md')
    .replace(/bg-gradient-hero/g, 'bg-background')
    .replace(/border-gold/g, 'border-border');
    
  if (content !== newContent) {
    fs.writeFileSync(file, newContent, 'utf8');
    console.log('Updated', file);
  }
});
