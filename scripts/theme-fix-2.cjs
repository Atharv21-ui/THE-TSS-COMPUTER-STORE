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

const replacements = [
  // Backgrounds
  { regex: /#111(?![0-9a-fA-F])/g, replace: 'var(--card-bg)' },
  { regex: /#0c0c12(?![0-9a-fA-F])/g, replace: 'var(--bg-main)' },
  { regex: /#1a1a1a(?![0-9a-fA-F])/g, replace: 'var(--card-bg)' },
  // Borders
  { regex: /rgba\(255,\s*255,\s*255,\s*0\.05\)/g, replace: 'var(--card-border)' },
  { regex: /rgba\(255,\s*255,\s*255,\s*0\.1\)/g, replace: 'var(--card-border)' },
  // Texts
  { regex: /#ffffff(?![0-9a-fA-F])/gi, replace: 'var(--card-text)' },
  { regex: /#fff(?![0-9a-fA-F])/gi, replace: 'var(--card-text)' },
  // Tailwind classes
  { regex: /hover:bg-\[#1a1a1a\]/g, replace: 'hover:bg-[var(--card-bg)]' },
  { regex: /hover:bg-\[#111\]/g, replace: 'hover:bg-[var(--card-bg)]' },
  { regex: /bg-\[#111\]/g, replace: 'bg-[var(--card-bg)]' }
];

let changedCount = 0;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  let originalContent = content;

  for (const { regex, replace } of replacements) {
    content = content.replace(regex, replace);
  }
  
  if (content !== originalContent) {
    fs.writeFileSync(file, content);
    console.log(`Updated ${file}`);
    changedCount++;
  }
}

console.log(`Done. Updated ${changedCount} files.`);
