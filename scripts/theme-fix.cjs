const fs = require('fs');
const path = require('path');

function walkSync(dir, filelist = []) {
  fs.readdirSync(dir).forEach(file => {
    const dirFile = path.join(dir, file);
    if (fs.statSync(dirFile).isDirectory()) {
      filelist = walkSync(dirFile, filelist);
    } else {
      filelist.push(dirFile);
    }
  });
  return filelist;
}

const files = walkSync(path.join(__dirname, '../src')).filter(f => f.endsWith('.tsx'));

const replacements = {
  "'#111'": "'var(--card-bg)'",
  '"#111"': '"var(--card-bg)"',
  "'#0c0c12'": "'var(--bg-main)'",
  '"#0c0c12"': '"var(--bg-main)"',
  "'#1a1a1a'": "'var(--card-bg)'",
  '"#1a1a1a"': '"var(--card-bg)"',
  "'#fff'": "'var(--card-text)'",
  '"#fff"': '"var(--card-text)"',
  "'#ffffff'": "'var(--card-text)'",
  '"#ffffff"': '"var(--card-text)"',
  "'white'": "'var(--card-text)'",
  '"white"': '"var(--card-text)"',
  "'#000'": "'var(--bg-main)'",
  '"#000"': '"var(--bg-main)"',
  "'black'": "'var(--bg-main)'",
  '"black"': '"var(--bg-main)"',
  "'rgba(255,255,255,0.05)'": "'var(--card-border)'",
  '"rgba(255,255,255,0.05)"': '"var(--card-border)"',
  "'rgba(255, 255, 255, 0.05)'": "'var(--card-border)'",
  '"rgba(255, 255, 255, 0.05)"': '"var(--card-border)"',
  "'rgba(255,255,255,0.1)'": "'var(--card-border)'",
  '"rgba(255,255,255,0.1)"': '"var(--card-border)"',
  "'rgba(255, 255, 255, 0.1)'": "'var(--card-border)'",
  '"rgba(255, 255, 255, 0.1)"': '"var(--card-border)"'
};

const keys = Object.keys(replacements).sort((a, b) => b.length - a.length);

// Escape regex special characters in keys
const escapeRegExp = (string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const regex = new RegExp(`(${keys.map(escapeRegExp).join('|')})`, 'g');

let changedCount = 0;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  let originalContent = content;

  content = content.replace(regex, match => replacements[match]);
  
  if (content !== originalContent) {
    fs.writeFileSync(file, content);
    console.log(`Updated ${file}`);
    changedCount++;
  }
}

console.log(`Done. Updated ${changedCount} files.`);
