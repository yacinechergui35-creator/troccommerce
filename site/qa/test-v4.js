// Tests des nouveautés v4 : accueil, pages légales, logo/icônes, photos, fiche commerce, export, PWA.
// Usage : node qa/test-v4.js [URL] [photo.jpg]   (serveur local : python3 -m http.server 8765)
const { chromium } = require('playwright');
const fs = require('fs');
const URL = process.argv[2] || 'http://localhost:8765/index.html';
const PHOTO = process.argv[3] || '/tmp/qa/photo.jpg';
const OUT = process.env.OUT || '/tmp/qa/v4';
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m); } };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  const shot = n => page.screenshot({ path: `${OUT}/${n}.png` });
  const full = n => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
  const toast = async () => (await page.locator('#toast').innerText()).trim();
  const seen = sel => page.waitForSelector(sel, { timeout: 3000 }).then(() => true, () => false);
  const noOverflow = async () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

  console.log('1. Logo, favicon et fichiers PWA');
  for (const f of ['icon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'og-image.png', 'site.webmanifest', 'sw.js', 'robots.txt']) {
    const r = await page.request.get(new globalThis.URL(f, URL).href); ok(r.ok(), `${f} servi`);
  }
  const man = await (await page.request.get(new globalThis.URL('site.webmanifest', URL).href)).json();
  ok(man.name === 'TrocCommerce' && man.icons.some(i => i.purpose === 'maskable'), 'manifest valide avec icône maskable');
  await page.goto(URL);
  ok(await page.locator('link[rel=icon][href="icon.svg"]').count() === 1, 'favicon SVG déclaré');
  ok(await page.locator('link[rel=apple-touch-icon]').count() === 1, 'icône iPhone déclarée');
  ok(await page.locator('meta[property="og:image"]').count() === 1, 'image de partage déclarée');
  ok(await page.locator('.land-top svg.mark').count() === 1, 'logo affiché dans l\'en-tête');

  console.log("2. Page d'accueil");
  ok(await page.locator('.hero h1').innerText().then(t => t.includes('sans argent')), 'titre principal');
  ok(await page.locator('.step').count() === 3, '3 étapes « Comment ça marche »');
  ok(await page.locator('.perk').count() === 4, '4 avantages');
  ok(await page.locator('.faq details').count() === 5, '5 questions FAQ');
  await page.click('.faq summary >> nth=0');
  ok(await page.locator('.faq details >> nth=0').evaluate(d => d.open), 'FAQ dépliable');
  ok(await noOverflow(), 'pas de débordement horizontal (390 px)');
  await full('01-accueil-mobile');
  await page.click('.land-top [data-act=start]');
  await page.waitForTimeout(500);
  ok(await page.locator('#a-name').isVisible(), 'bouton en-tête → formulaire d\'inscription');
  ok(await page.evaluate(() => document.activeElement.id) === 'a-name', 'focus sur le nom du commerce');

  console.log('3. Pages légales (visiteur)');
  await page.click('.site-foot a[href="#/legal/mentions"]');
  await page.waitForSelector('.doc h1');
  ok((await page.locator('.doc h1').innerText()) === 'Mentions légales', 'mentions légales');
  ok(await page.locator('.doc .todo').count() > 0, 'champs à compléter signalés');
  ok((await page.title()).startsWith('Mentions légales'), 'titre de l\'onglet');
  await shot('02-mentions');
  await page.click('.doc-tabs a[href="#/legal/cgu"]');
  await page.waitForSelector('.doc h1:has-text("Conditions")');
  ok((await page.locator('.doc').innerText()).includes('Produits proposés'), 'CGU');
  await page.click('.doc-tabs a[href="#/legal/confidentialite"]');
  await page.waitForSelector('.doc h1:has-text("confidentialité")');
  ok((await page.locator('.doc').innerText()).includes('RGPD'), 'confidentialité (RGPD)');
  await page.click('.land-top button[data-act=home]');
  ok(await page.locator('.hero').isVisible(), "retour à l'accueil");

  console.log('4. Inscription avec liens CGU');
  if (!(await page.locator('#a-name').count())) await page.click('.hero [data-act=mode][data-v=signup]');
  ok(await page.locator('#authForm a[href="#/legal/cgu"]').count() === 1, 'lien CGU dans la case à cocher');
  await page.fill('#a-email', 'epicerie@test.fr'); await page.fill('#a-name', 'Épicerie du Marché'); await page.fill('#a-city', 'Lyon 4e');
  await page.fill('#a-pw', 'motdepasse1'); await page.fill('#a-pw2', 'motdepasse1'); await page.check('#a-terms');
  await page.click('#authForm button.primary'); await page.waitForSelector('.app');
  ok(await page.locator('header.bar svg.mark').count() === 1, 'logo dans l\'appli');

  console.log('5. Photo produit');
  await page.click('.page-h [data-act=new-product]');
  await page.setInputFiles('#f-photo', PHOTO);
  await page.waitForSelector('.photo-in .prev img');
  const src = await page.locator('.photo-in .prev img').getAttribute('src');
  ok(src.startsWith('data:image/jpeg'), 'photo convertie en JPEG');
  ok(src.length < 200000, `photo compressée (${Math.round(src.length / 1024)} Ko)`);
  const dims = await page.locator('.photo-in .prev img').evaluate(i => [i.naturalWidth, i.naturalHeight]);
  ok(Math.max(...dims) === 800, `photo redimensionnée (${dims.join('×')})`);
  await page.fill('#f-name', "Huile d'olive bio"); await page.fill('#f-qty', '12'); await page.fill('#f-unit', 'bouteilles');
  await shot('03-ajout-photo');
  await page.click('#productForm button.primary');
  ok((await toast()).includes('ajouté'), 'produit avec photo ajouté');
  ok(await page.locator('article img.thumb').count() === 1, 'miniature dans Mon stock');
  await page.click('[data-act=edit-product]');
  ok(await page.locator('.photo-in .prev img').count() === 1, 'photo conservée à la modification');
  await page.click('[data-act=remove-photo]');
  ok(await page.locator('.photo-in .prev img').count() === 0, 'photo retirable');
  await page.click('[data-act=close]');
  await page.click('.page-h [data-act=new-product]');
  await page.fill('#f-name', 'Miel de lavande'); await page.fill('#f-qty', '8'); await page.fill('#f-unit', 'pots');
  await page.click('#productForm button.primary');

  console.log('6. Profil : « ce que je recherche » + fiche');
  await page.click('[data-act=menu]'); await page.click('[data-act=open-profile]');
  await page.fill('#pr-desc', 'Épicerie fine et produits locaux.'); await page.fill('#pr-wanted', 'Café en grains, bocaux en verre');
  await page.click('#profileForm button.primary');
  await page.click('[data-act=menu]'); await page.click('.menu [data-act=biz]');
  await page.waitForSelector('.biz-card');
  ok((await page.locator('.wanted').innerText()).includes('Café en grains'), 'fiche affiche ce que je recherche');
  ok(await page.locator('.biz-card [data-act=open-profile]').isVisible(), 'bouton « Modifier ma fiche » sur sa propre fiche');
  ok(await page.locator('main article [data-act=propose]').count() === 0, 'pas de bouton « Proposer » sur ses propres produits');
  ok(await page.locator('a.tab[aria-current=page][href="#/vitrine"]').count() === 1, 'onglet Vitrine actif');
  await shot('04-ma-fiche');

  console.log('7. Export des données');
  await page.click('[data-act=menu]');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=export]')]);
  const data = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  ok(dl.suggestedFilename().startsWith('troccommerce-mes-donnees-'), 'fichier téléchargé');
  ok(data.account.email === 'epicerie@test.fr' && data.products.length === 2 && !JSON.stringify(data).includes('password_hash'), 'export complet sans mot de passe');

  console.log('8. Pages légales (connecté)');
  await page.click('.app-foot a[href="#/legal/cgu"]');
  await page.waitForSelector('.doc');
  await page.click('.land-top button[data-act=home]');
  ok(await page.waitForSelector('.app', {timeout: 3000}).then(() => true, () => false), "retour à l'application");

  console.log('9. Second commerce : vitrine avec photo et fiche');
  await page.click('[data-act=menu]'); await page.click('[data-act=logout]');
  if (!(await page.locator('#a-name').count())) await page.click('.hero [data-act=mode][data-v=signup]');
  await page.fill('#a-email', 'cafe@test.fr'); await page.fill('#a-name', 'Café des Arts'); await page.selectOption('#a-kind', 'Café');
  await page.fill('#a-pw', 'motdepasse2'); await page.fill('#a-pw2', 'motdepasse2'); await page.check('#a-terms');
  await page.click('#authForm button.primary'); await page.waitForSelector('.app');
  await page.click('.page-h [data-act=new-product]');
  await page.fill('#f-name', 'Café en grains'); await page.fill('#f-qty', '10'); await page.fill('#f-unit', 'kg');
  await page.click('#productForm button.primary');
  await page.click('a.tab[href="#/vitrine"]'); await page.waitForTimeout(100);
  ok(await page.locator('article img.ph').count() === 1, 'photo visible dans la vitrine');
  ok(await page.locator('article [data-act=propose]').count() === 2, 'bouton « Proposer » sur chaque produit');
  await shot('05-vitrine-photo');
  await page.click('article >> nth=0 >> .bizlink');
  await page.waitForSelector('.biz-card');
  ok((await page.locator('.biz-card h1').innerText()) === 'Épicerie du Marché', 'fiche de l\'autre commerce');
  ok(await page.locator('main article [data-act=propose]').count() === 2, 'ses produits proposables depuis la fiche');
  await shot('06-fiche-commerce');
  await page.click('.biz-card [data-act=chat]');
  ok(page.url().includes('#/messages/'), 'bouton « Écrire » ouvre la conversation');
  await page.click('.thead .bizlink');
  ok(await seen('.biz-card'), 'nom dans la conversation → fiche');
  await page.click('[data-act=back]');
  ok(await seen('.thread'), 'bouton retour de la fiche');

  console.log('10. Service worker (hors connexion)');
  await page.goto(URL + '#/vitrine'); await page.waitForTimeout(800);
  ok(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())), 'service worker enregistré');

  console.log('11. Petits écrans et ordinateur');
  const small = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true });
  const sp = await small.newPage(); await sp.goto(URL);
  ok(await sp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'accueil 320 px sans débordement');
  await sp.goto(URL + '#/legal/confidentialite'); await sp.waitForSelector('.doc');
  ok(await sp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'page légale 320 px sans débordement');
  const desk = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  const dp = await desk.newPage(); await dp.goto(URL); await dp.waitForTimeout(600);
  await dp.screenshot({ path: `${OUT}/07-accueil-ordinateur.png` });
  await dp.screenshot({ path: `${OUT}/08-accueil-ordinateur-complet.png`, fullPage: true });
  const [h, f] = await Promise.all([dp.locator('.hero h1').boundingBox(), dp.locator('#authForm').boundingBox()]);
  ok(f.x > h.x + h.width - 5, 'ordinateur : formulaire à droite du titre');

  ok(errors.length === 0, 'aucune erreur JavaScript' + (errors.length ? ' : ' + errors.join(' | ') : ''));
  console.log(`\n${pass} réussis, ${fail} échoués`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
