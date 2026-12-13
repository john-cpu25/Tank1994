import asyncio,sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        pg=await b.new_page(viewport={'width':1280,'height':720})
        errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.on('console',lambda m: errs.append('console:'+m.text) if m.type=='error' else None)
        await pg.goto('file:///home/claude/work/Tankzors.html')
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path='s_menu.png')
        # stress: all levels simulated
        r=await pg.evaluate('''()=>{
          const out=[];const g=window.__game;
          for(let i=0;i<70;i++){
            try{ g.newGame(i,false); const G=g.G; G.player.invuln=1e9;
              for(let k=0;k<60*25;k++){ g.update(1/60); }
              out.push(i+':'+G.obj.kind+':E'+G.enemyQ.length+'+'+G.tanks.filter(t=>t.alive&&t.fac===1).length+':A'+G.tanks.filter(t=>t.alive&&t.fac===0).length+(G.ended?(':END'+G.result):''));
            }catch(e){ out.push(i+' ERR '+e.stack); }
          }
          return out.join('\\n');}''')
        print(r)
        print('ERRS',errs[:10])
        await b.close()
asyncio.run(main())
