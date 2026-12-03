"""Kledning og tekking: mønster på fasadene (fullt, bare ved hjørnene, av), overstyring per vegg og materialtekster."""
import asyncio, os, sys, re
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(700)
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        # samlet lengde (mm på papiret) av mønsterstrekene på arket
        pat=lambda: pg.evaluate("""Math.round([...DNTTegn.sheets()[0].svg.matchAll(/<line x1="([-\\d.]+)" y1="([-\\d.]+)" x2="([-\\d.]+)" y2="([-\\d.]+)" stroke-width="0.09"/g)].reduce((s,m)=>s+Math.hypot(m[3]-m[1],m[4]-m[2]),0))""")
        m=await Mo(); ok(all(t.get('clad') for t in m['types'].values()) and m['types']['lv']['clad']=='laft' and m['types']['yv96']['clad']=='liggende', 'veggtypene har kledning (laft for laftevegg, liggende for yttervegg)')
        full=await pat(); ok(full>150, f'fullt mønster på fasadene: {full} streker')
        await R('setSheet',{'pattern':'corner'}); corner=await pat(); ok(0<corner<full*0.7, f'bare ved hjørnene gir færre streker: {corner}')
        await R('setSheet',{'pattern':'off'}); ok(await pat()==0, 'mønster av')
        await R('setSheet',{'pattern':'full'})
        await R('setType',{'key':'yv96','clad':'staaende'}); st=await pat(); ok(st>0 and st!=full, f'stående kledning gir annet mønster: {st}')
        south=[w for w in m['walls'] if w['a']['y']==50 and w['b']['y']==50][0]
        await R('updateWall',{'id':south['id'],'clad':'ingen'}); ok(await pat()<st, 'kledning av på sørveggen (overstyring per vegg)')
        await R('updateWall',{'id':south['id'],'clad':''}); ok('clad' not in [w for w in (await Mo())['walls'] if w['id']==south['id']][0], 'tilbake til veggtypens kledning')
        try: await R('setType',{'key':'yv96','clad':'gull'}); ok(False,'ukjent kledning avvist')
        except Exception: ok(True,'ukjent kledning avvist')
        await R('updateRoof',{'id':m['roofs'][0]['id'],'mat':'stein'}); ok(await pat()>st, 'takstein gir rutenett på taket')
        n=await R('addMaterialNotes',{}); n2=await R('addMaterialNotes',{})
        an=[a for a in (await Mo())['annots'] if a.get('auto')=='mat']
        ok(n==8 and len(an)==8, f'materialtekster: {n} merknader, ikke duplisert ved ny kjøring ({len(an)})')
        svg=(await pg.evaluate('DNTTegn.sheets()'))[0]['svg']; ok('Stående dobbelfals' in svg and 'Takstein, 20°' in svg, 'tekstene viser kledning og tekking med takvinkel')
        await pg.keyboard.press('Control+z'); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(100)
        ok(not any(a.get('auto')=='mat' for a in (await Mo())['annots']), 'angre fjerner materialtekstene')
        dxf=await pg.evaluate('DNTTegn.toDXF()'); ok('MONSTER' in dxf.split('ENTITIES')[1], 'mønsteret har eget lag i DXF')
        # panelet: kledning på veggtype og vegg
        await pg.evaluate('DNTTegn.select([])'); await pg.wait_for_timeout(100)
        await pg.select_option('#props select[data-tc=yv96]','tommermann'); await pg.wait_for_timeout(100)
        ok((await Mo())['types']['yv96']['clad']=='tommermann', 'kledning valgt for veggtypen i prosjektpanelet')
        await pg.evaluate('id=>DNTTegn.select(id)',south['id']); await pg.wait_for_timeout(100)
        await pg.select_option('#props select[data-f=clad]','plater'); await pg.wait_for_timeout(100)
        ok([w for w in (await Mo())['walls'] if w['id']==south['id']][0].get('clad')=='plater', 'kledning overstyrt i veggpanelet')
        await pg.evaluate('DNTTegn.view("S")'); await pg.wait_for_timeout(300); await pg.locator('#v3').screenshot(path=os.path.join(OUT,'kledning_3d_sor.png'))
        print('ERR',errs); await b.close()
asyncio.run(main())
