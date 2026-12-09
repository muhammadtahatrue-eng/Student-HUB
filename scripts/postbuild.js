import fs from 'fs';
import path from 'path';
import { generateSeoAssets } from './generateSeoAssets.mjs';

// Syncs dist/ to both docs/ (for GitHub Pages "/docs" folder & GitHub Actions)
// and root /assets + /.nojekyll + /404.html (for GitHub Pages "/ (root)" folder deployment)
const distDir = path.resolve('dist');
const docsDir = path.resolve('docs');
const rootAssetsDir = path.resolve('assets');
const distAssetsDir = path.resolve('dist/assets');

if (fs.existsSync(distDir)) {
  // 0. Generate fresh sitemap.xml & robots.txt into dist/ before mirroring
  await generateSeoAssets(distDir);

  // 1. Sync full build to /docs
  if (fs.existsSync(docsDir)) {
    fs.rmSync(docsDir, { recursive: true, force: true });
  }
  fs.cpSync(distDir, docsDir, { recursive: true });

  // 2. Sync compiled assets to root /assets so "/ (root)" branch deployments work out-of-the-box
  if (fs.existsSync(distAssetsDir)) {
    if (fs.existsSync(rootAssetsDir)) {
      fs.rmSync(rootAssetsDir, { recursive: true, force: true });
    }
    fs.cpSync(distAssetsDir, rootAssetsDir, { recursive: true });
  }

  // 3. Ensure .nojekyll, 404.html, favicon.svg, robots.txt, and sitemap.xml exist at repository root "/"
  const distNoJekyll = path.resolve('dist/.nojekyll');
  const rootNoJekyll = path.resolve('.nojekyll');
  if (fs.existsSync(distNoJekyll)) {
    fs.copyFileSync(distNoJekyll, rootNoJekyll);
  } else {
    fs.writeFileSync(rootNoJekyll, '');
  }

  const rootMirrorFiles = ['404.html', 'favicon.svg', 'robots.txt', 'sitemap.xml'];
  for (const fileName of rootMirrorFiles) {
    const distFile = path.resolve('dist', fileName);
    const rootFile = path.resolve(fileName);
    if (fs.existsSync(distFile)) {
      fs.copyFileSync(distFile, rootFile);
    }
  }

  console.log('✓ Synced production build + SEO assets to /docs and root directory.');
}
