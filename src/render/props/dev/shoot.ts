// Pictures of the props gallery in every look, one browser for all.   npx tsx src/render/props/dev/shoot.ts out=.shots/props looks=bureau,ink [hand=1] [on=1] [fire=a] [cam=name:px,py,pz,tx,ty,tz ...]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { slot } from '../../../../scripts/lib/slot';
await slot('shot', 3);
const args = process.argv.slice(2), opt = (k: string) => args.filter((r) => r.startsWith(k + '=')).map((r) => r.slice(k.length + 1)), out = opt('out')[0] ?? '.shots/props', hand = opt('hand')[0] === '1', on = opt('on')[0] ?? '0', fire = opt('fire')[0], down = opt('down')[0]?.split(',').map(Number); // down=1,0,0 turns the player's gravity
mkdirSync(out, { recursive: true });
const cams = opt('cam').length ? opt('cam') : ['devices:13,5,15,13,2.6,6', 'light:29,5.5,16,30,3,4', 'gates:41,5,25,42,3,16', 'furniture:14,5,33,14,3,25', 'more:32,5,33,32,3,25', 'big:30,7,46,30,4,34'];
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); const url = server.resolvedUrls!.local[0];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu'] });
try {
  await Promise.all((opt('looks')[0] ?? 'bureau,tidal,ink').split(',').map(async (look) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.on('pageerror', (e) => console.log(look, e.message)); page.on('console', (m) => { if (m.type() === 'error' || /props:|THREE/.test(m.text())) console.log(look, m.text().slice(0, 400)); });
    await page.goto(`${url}src/render/props/dev/gallery.html?look=${look}&on=${on}${hand ? '&hand' : ''}${opt('full')[0] ? '&full' : ''}`); await page.waitForFunction(() => (window as any).ready, undefined, { timeout: 40000 });
    await page.addStyleTag({ content: '#p{display:none}' }); await page.waitForTimeout(500);
    for (const c of cams) { const [name, nums] = c.split(':'); await page.evaluate((n) => (window as any).shot(...n), nums.split(',').map(Number)); if (down) await page.evaluate((d) => { (window as any).world.player.down.set(...d); }, down); if (fire) await page.evaluate((f) => { const w = window as any, p = w.world.player.pos; w.props.onEvents([{ t: 'shoot', rift: f, from: p, to: p, ok: true }]); }, fire); await page.waitForTimeout(fire ? 60 : hand ? 1300 : 250); await page.screenshot({ path: `${out}/${look}-${name}.png` }); }
    console.log(look, JSON.stringify(await page.evaluate(() => (window as any).G.info)));
  }));
} finally { await browser.close(); await server.close(); }
process.exit(0);
