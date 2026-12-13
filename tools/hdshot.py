import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        pg=await b.new_page(viewport={'width':1366,'height':768})
        errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file:///home/claude/work/Tankzors.html'); await pg.wait_for_timeout(1500)
        for lv,n in [(0,'a'),(22,'b'),(5,'c')]:
            await pg.evaluate(f'()=>window.__game.openBrief({lv})'); await pg.click('#briefStart'); await pg.wait_for_timeout(300)
            await pg.keyboard.down('ArrowDown'); await pg.wait_for_timeout(700); await pg.keyboard.up('ArrowDown')
            await pg.keyboard.down('Space'); await pg.wait_for_timeout(1500); await pg.keyboard.up('Space')
            await pg.screenshot(path=f'hd_{n}.png'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        print(errs); await b.close()
asyncio.run(main())
