import fs from 'fs';
import path from 'path';
import { generateSeoAssets } from './generateSeoAssets.mjs';

// Syncs dist/ to both docs/ (for GitHub Pages "/docs" folder & GitHub Actions)
// and root /assets + /.nojekyll + /404.html (for GitHub Pages "/ (root)" folder deployment)
const distDir = path.resolve('dist');
const docsDir = path.resolve('docs');
const rootAssetsDir = path.resolve('assets');
const distAssetsDir = path.resolve('dist/assets');

async function runPostbuild() {
  if (fs.existsSync(distDir)) {
    // 0. Generate dynamic sitemap.xml & robots.txt for public indexable resources
    await generateSeoAssets(['dist', 'public']);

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

    // 3. Ensure .nojekyll, 404.html, favicon.svg, sitemap.xml, and robots.txt exist at repository root "/"
    const distNoJekyll = path.resolve('dist/.nojekyll');
    const rootNoJekyll = path.resolve('.nojekyll');
    if (fs.existsSync(distNoJekyll)) {
      fs.copyFileSync(distNoJekyll, rootNoJekyll);
    } else {
      fs.writeFileSync(rootNoJekyll, '');
    }

    for (const rootFile of ['404.html', 'favicon.svg', 'sitemap.xml', 'robots.txt']) {
      const srcPath = path.resolve('dist', rootFile);
      const destPath = path.resolve(rootFile);
      if (fs.existsSync(srcPath)) {
        fs.copyFileSync(srcPath, destPath);
      }
    }

    console.log('✓ Synced production build to /docs and root /assets for GitHub Pages.');
  }
}

runPostbuild().catch(err => {
  console.error('Postbuild failed:', err);
  process.exitCode = 1;
});
