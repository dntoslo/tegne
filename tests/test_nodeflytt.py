"""Flytting av veggnoder: dører og vinduer blir stående, veggen strekkes fra noden til nærmeste åpning."""
import asyncio, math, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
def centers(m):
    W={w['id']:w for w in m['walls']}; out={}
    for o in m['openings']:
        w=W[o['wall']]; dx,dy=w['b']['x']-w['a']['x'],w['b']['y']-w['a']['y']; L=math.hypot(dx,dy)
        out[o['kind']]=(round(w['a']['x']+dx/L*o['offset']),round(w['a']['y']+dy/L*o['offset']))
    return out
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(500)
        await pg.evaluate("DNTTegn.load({name:'Test',walls:[],types:null})")
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        S=lambda x,y: pg.evaluate('p=>DNTTegn._toS(p)',{'x':x,'y':y})
        await R('addWall',{'a':{'x':0,'y':0},'b':{'x':6000,'y':0},'type':'yv'})
        await R('addWall',{'a':{'x':6000,'y':0},'b':{'x':6000,'y':4000},'type':'yv'})
        n=await R('addWall',{'a':{'x':6000,'y':4000},'b':{'x':0,'y':4000},'type':'yv'})
        e=(await Mo())['walls'][1]['id']
        await R('addWall',{'a':{'x':0,'y':4000},'b':{'x':0,'y':0},'type':'yv'})
        await R('addOpening',{'wall':n,'kind':'window','offset':2000})
        await R('addOpening',{'wall':n,'kind':'door','offset':4500})
        c0=centers(await Mo()); ok(c0=={'window':(4000,4000),'door':(1500,4000)}, f'utgangspunkt {c0}')
        await R('moveEndpoint',{'id':n,'end':'a','to':{'x':7000,'y':4000}})
        c=centers(await Mo()); ok(c==c0, f'nodeflytt via API: åpningene står i ro {c}')
        await pg.evaluate('DNTTegn.fit()'); await pg.wait_for_timeout(100)
        await pg.keyboard.press('m'); s=await S(7000,4000); await pg.mouse.move(s['x'],s['y'],steps=3); await pg.mouse.click(s['x'],s['y'])
        s=await S(7000,5000); await pg.mouse.move(s['x'],s['y'],steps=5); await pg.keyboard.type('800'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        m=await Mo(); w=[x for x in m['walls'] if x['id']==n][0]
        ok(abs(w['a']['y']-4800)<1, f'Flytt (M) på hjørnet med 800: {w["a"]}')
        c=centers(m); dist=lambda q: round(math.hypot(q[0],q[1]-4000))
        ok(dist(c['door'])==1500 and dist(c['window'])==4000, f'skrå vegg: avstanden fra den faste enden er uendret (1500/4000): {c}')
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(100)
        await R('moveWall',{'id':e,'dx':500})
        c=centers(await Mo()); ok(c==c0, f'flytt nabovegg: åpningene står i ro {c}')
        await R('updateWall',{'id':n,'length':5000})
        c=centers(await Mo()); ok(c['window']==(4000,4000), f'endret lengde fra startpunktet: vindu i ro {c}')
        # T-vegg som står inntil en vegg som forlenges, skal bli stående (eksempelet: WC-veggen og mellomveggen mellom WC-ene)
        await pg.evaluate('DNTTegn.load(DNTTegn.example())'); m=await Mo()
        wc=[w for w in m['walls'] if w['a']['y']==1350 and w['b']['y']==1350][0]; mid=[w for w in m['walls'] if w['a']['x']==6850 and w['b']['x']==6850][0]
        end='a' if wc['a']['x']<wc['b']['x'] else 'b'
        await R('moveEndpoint',{'id':wc['id'],'end':end,'to':{'x':4500,'y':1350}})
        m=await Mo(); mid2=[w for w in m['walls'] if w['id']==mid['id']][0]
        ok(mid2['a']['x']==6850 and mid2['b']['x']==6850, f"mellomveggen står i ro når WC-veggen forlenges: {mid2['a']} {mid2['b']}")
        w=[w for w in m['walls'] if w['id']==wc['id']][0]; dx=1 if w['b']['x']>w['a']['x'] else -1
        xs=sorted(round(w['a']['x']+dx*o['offset']) for o in m['openings'] if o['wall']==wc['id'])
        ok(xs==[6295,7405], f'WC-dørene står i ro: {xs}')
        print('ERR',errs); await b.close()
asyncio.run(main())
