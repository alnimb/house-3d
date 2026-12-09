import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

function copyTree(from, to) {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const sourcePath = path.join(from, entry.name);
    const targetPath = path.join(to, entry.name);
    if (entry.isDirectory()) copyTree(sourcePath, targetPath);
    else if (entry.isFile()) copyFileSync(sourcePath, targetPath);
  }
}

if (process.platform !== 'win32') throw new Error('This packaging command targets Windows.');
const source = path.resolve('node_modules/electron/dist');
if (!existsSync(path.join(source, 'electron.exe'))) {
  throw new Error('Electron runtime missing. Run: npm exec install-electron');
}

const releaseRoot = path.resolve('release');
const output = path.resolve(releaseRoot, 'GoodHouse-win32-x64');
if (!output.startsWith(`${releaseRoot}${path.sep}`)) throw new Error('Unsafe release path');
mkdirSync(releaseRoot, { recursive: true });
rmSync(output, { recursive: true, force: true });
copyTree(source, output);

const appRoot = path.join(output, 'resources', 'app');
mkdirSync(path.join(appRoot, 'electron'), { recursive: true });
const project = JSON.parse(readFileSync('package.json', 'utf8'));
writeFileSync(
  path.join(appRoot, 'package.json'),
  JSON.stringify(
    {
      name: project.name,
      version: project.version,
      main: 'electron/main.cjs',
    },
    null,
    2,
  ),
);
copyFileSync('electron/main.cjs', path.join(appRoot, 'electron', 'main.cjs'));
copyTree('dist', path.join(appRoot, 'dist'));
writeFileSync(path.join(output, '启动好房子.cmd'), '@echo off\r\nstart "" "%~dp0electron.exe"\r\n');
console.log(`Offline Windows package: ${output}`);
