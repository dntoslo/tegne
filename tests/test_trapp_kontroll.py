"""Kontrollfunn for trapper og utsparinger (8. desember 2026, kveld): trappen går bare til etasjen rett over, følger overkanten av dekket den
kommer opp på, foten i hullet til trappen under gir avvik, repos for flere boenheter er nevnt som ikke kontrollert, statuslinjen viser det
skrevne tallet én gang, gjør om nektes midt i en trapp eller utsparing, en utsparing bundet til et slettet dekke virker igjen, et dekke i en
annen etasje avvises, og hullet rundt en pipe blir tomt når pipa ikke lenger går gjennom gulvet."""
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(1500)
        await pg.evaluate("localStorage.removeItem('dnttegn.snap')")
        await pg.evaluate("DNTTegn.load({name:'Trappkontroll',walls:[],types:null})")
        await pg.evaluate("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def Rerr(c,a):
            return await pg.evaluate('([c,a])=>{try{DNTTegn.run(c,a);return null}catch(e){return e.message}}',[c,a])
        ST=lambda i: pg.evaluate('i=>DNTTegn.stair(i)',i)
        SL=lambda i: pg.evaluate('i=>DNTTegn.slab(i)',i)
        SO=lambda i: pg.evaluate('i=>DNTTegn.slabOpening(i)',i)
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        toast=lambda: pg.evaluate("(document.querySelector('#toast')||{}).textContent||''")
        hud=lambda: pg.evaluate("(document.querySelector('#hud')||{}).textContent||''")
        key=pg.keyboard.press
        def avvik(s): return sorted(c['key'] for c in s['checks'] if c['level']=='avvik')
        for a,bb in [((0,0),(8000,0)),((8000,0),(8000,5000)),((8000,5000),(0,5000)),((0,5000),(0,0))]:
            await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv','height':2400})
        await R('addLevel',{'z':2350,'copyWalls':1,'slab':1,'thick':250})
        await R('addLevel',{'z':4700,'copyWalls':1,'slab':1,'thick':250})
        L=await pg.evaluate('DNTTegn.levels()'); L1,L2,L3=L[0]['id'],L[1]['id'],L[2]['id']
        m=await Mo(); s2=[s['id'] for s in m['slabs'] if s['lvl']==L2][0]; s3=[s['id'] for s in m['slabs'] if s['lvl']==L3][0]
        await pg.evaluate('i=>DNTTegn.level(i)',L1)

        # 1 og 5: to forbi en etasje avvises
        e=await Rerr('addStair',{'x':1000,'y':2500,'ang':0,'lvl':L1,'to':L3})
        ok(e and 'rett over' in e and len((await Mo())['stairs'])==0, f'addStair to to etasjer opp avvises: {e}')
        st=await R('addStair',{'x':1000,'y':2500,'ang':0,'lvl':L1})
        e=await Rerr('updateStair',{'id':st,'to':L3}); s=await ST(st)
        ok(e and 'rett over' in e and s['to']==L2, f'updateStair to to etasjer opp avvises: {e} (to {s["to"]})')
        mm=await Mo(); mm['stairs'][0]['to']=L3; await pg.evaluate('m=>DNTTegn.load(m)',mm); s=await ST(st)
        ok(s['to']==L2, f'en eldre fil med to forbi en etasje får etasjen rett over: {s["to"]}')
        await pg.evaluate('i=>DNTTegn.level(i)',L1)

        # 2: overkanten av dekket over (top)
        s=await ST(st); ok(s['height']==2350 and s['n']==13, f"før: høyde {s['height']} n {s['n']}")
        await R('updateSlab',{'id':s2,'top':100}); s=await ST(st); top=(await SL(s2))['top']
        ok(top==2450 and s['height']==2450 and abs(s['rise']*s['n']-2450)<0.5 and s['under']==2200, f"top 100: trappen går til 2450 (overkant {top}): høyde {s['height']} n {s['n']} R {s['rise']} under {s['under']}")
        jevn=[c for c in s['checks'] if c['key']=='jevn'][0]['msg']
        ok(str(s['n']) in jevn and avvik(s)==[], f'like opptrinn og ingen avvik: {jevn} {avvik(s)}')
        await R('updateSlab',{'id':s2,'top':0}); s=await ST(st); ok(s['height']==2350, f"top 0 igjen: {s['height']}")

        # 3: trapp i 2. etasje med foten i hullet til trappen fra 1. etasje
        await pg.evaluate('i=>DNTTegn.level(i)',L2)
        st2=await R('addStair',{'x':1500,'y':2500,'ang':0,'lvl':L2}); note=await pg.evaluate('DNTTegn.note()'); s=await ST(st2)
        ok('fot' in avvik(s) and 'hullet til trappen' in note, f"foten i hullet gir avvik og melding: {avvik(s)} {note}")
        await R('updateStair',{'id':st2,'x':5200,'y':2500}); s=await ST(st2)
        ok('fot' not in avvik(s), f'flyttet ut av hullet: {avvik(s)}')
        await R('delete',{'id':st2})

        # 4: flere boenheter: repos 1500 er nevnt som ikke kontrollert
        await R('setSite',{'stairRule':'flere'}); s=await ST(st)
        c=[c for c in s['checks'] if c['key']=='repos_lengde']
        ok(c and c[0]['level']=='info' and c[0]['limit']==1500 and '500 mm' in c[0]['msg'] and 'ikke kontrollert' in c[0]['msg'], f'repos 1500 nevnt: {c}')
        await R('setSite',{'stairRule':'generell'}); s=await ST(st)
        ok(not any(c['key']=='repos_lengde' for c in s['checks']), 'generell: ikke nevnt')

        # 6: statuslinjen viser det skrevne tallet én gang
        await pg.evaluate('i=>DNTTegn.level(i)',L1); await key('Escape'); await key('Escape')
        await key('e'); a=await S(5000,1500); await pg.mouse.click(a['x'],a['y']); n=await S(7000,1500); await pg.mouse.move(n['x'],n['y'])
        for ch in '3120': await key(ch)
        await pg.wait_for_timeout(150); h=await hud(); ok(h.count('skrevet')==1, f'trapp: «skrevet» én gang: {h.count("skrevet")} {h[:160]} {await pg.evaluate("DNTTegn.busy()")}')
        await key('Escape'); await key('Escape')
        # 7: gjør om nektes midt i en trapp
        await R('addPost',{'x':500,'y':500}); await pg.evaluate('DNTTegn.undo()'); np0=len((await Mo())['posts'])
        await key('e'); await pg.mouse.click(a['x'],a['y']); busy=await pg.evaluate('DNTTegn.busy()')
        await key('Control+y'); t=await toast(); np1=len((await Mo())['posts'])
        ok(busy=='tegner trapp' and np1==np0 and 'Avslutt det du tegner' in t, f'Ctrl+Y midt i en trapp: {busy}, {np0}->{np1}, {t}')
        await key('Escape'); await key('Escape')
        # utsparing: H, første hjørne, skrevet tall og Ctrl+Y
        await pg.evaluate('i=>DNTTegn.level(i)',L2); await key('h'); await pg.mouse.click(a['x'],a['y']); await pg.mouse.move(n['x'],n['y']+50)
        for ch in '1200;900': await key(ch)
        await pg.wait_for_timeout(150); h=await hud(); ok(h.count('skrevet')==1, f'utsparing: «skrevet» én gang: {h.count("skrevet")}')
        await key('Control+y'); t=await toast(); np1=len((await Mo())['posts'])
        ok(np1==np0 and 'Avslutt det du tegner' in t, f'Ctrl+Y midt i en utsparing: {np0}->{np1}, {t}')
        await key('Escape'); await key('Escape'); await key('Escape')

        # 8: utsparing bundet til et dekke
        e=await Rerr('addSlabOpening',{'x':6000,'y':2500,'w':800,'d':600,'lvl':L2,'slab':s3})
        ok(e and 'samme etasje' in e, f'dekke i en annen etasje avvises: {e}')
        u=await R('addSlabOpening',{'x':6000,'y':2500,'w':800,'d':600,'lvl':L2,'slab':s2}); o=await SO(u)
        ok(o['slabs']==[s2], f"bundet til dekket i 2. etasje: {o['slabs']}")
        await R('delete',{'id':s2}); m=await Mo(); uo=[x for x in m['slabOpenings'] if x['id']==u][0]
        ok(not uo.get('slab'), f"dekket slettes: utsparingen er ikke lenger bundet: {uo.get('slab')!r}")
        ns=await R('addSlab',{'lvl':L2}); o=await SO(u); sl=await SL(ns)
        ok(o['slabs']==[ns] and sl['holes']>=1, f"nytt dekke får hullet: {o['slabs']} hull {sl['holes']}")
        # bundet til et dekke som er borte (eldre fil): virker som ubundet
        mm=await Mo(); [x for x in mm['slabOpenings'] if x['id']==u][0]['slab']='borte'; await pg.evaluate('m=>DNTTegn.load(m)',mm); o=await SO(u)
        ok(o['slabs']==[ns], f"bundet til et dekke som ikke finnes: hullet virker: {o['slabs']}")

        # 9: pipe som gjøres kortere
        await pg.evaluate('i=>DNTTegn.level(i)',L1)
        await R('addPost',{'kind':'pipe','x':6500,'y':4000,'dia':200,'z0':0,'z1':5500}); pid=[q for q in (await Mo())['posts'] if q['kind']=='pipe'][0]['id']
        await pg.evaluate('i=>DNTTegn.level(i)',L3); h3=await R('addSlabOpening',{'post':pid}); o=await SO(h3)
        ok(o['lvl']==L3 and o['slabs']==[s3], f"hull rundt pipa i 3. etasje: {o['lvl']} {o['slabs']}")
        await R('updatePost',{'id':pid,'z1':2000}); note=await pg.evaluate('DNTTegn.note()'); o=await SO(h3)
        ok(o['slabs']==[] and 'går ikke lenger opp gjennom gulvet' in note, f"pipa kortere: ikke noe hull, melding: {o['slabs']} {note}")
        ok((await SL(s3))['holes']==0, 'dekket i 3. etasje har ikke hullet')
        await R('updatePost',{'id':pid,'z1':5500}); o=await SO(h3)
        ok(o['slabs']==[s3], f"høyere igjen: hullet er tilbake: {o['slabs']}")
        print('\n'.join(errs) if errs else 'OK   ingen sidefeil')
        await b.close()
asyncio.run(main())
