"""Tegner opp Slettningsbu sikringshytte via kommando-API-et (samme API som Claude skal bruke).
Mål er tatt fra skissene (plan og snitt i 1:10 mm/px, fasader 15,8 mm/px).
Origo i utvendig sørvesthjørne, x mot øst, y mot nord, mm."""
import asyncio, json
from playwright.async_api import async_playwright
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *

CMDS = [
 ("setName", {"name": "Slettningsbu sikringshytte"}),
 ("setType", {"key": "yv96", "name": "Yttervegg 100 (målt fra tegning 1996)", "t": 100, "c": "#cdb894", "ext": True}),
 ("setType", {"key": "iv96", "name": "Innervegg 100 (målt fra tegning 1996)", "t": 100, "c": "#e2d8c8", "ext": False}),
 ("setSite", {"ground": -650}),
]
YTTER = [((50,50),(7950,50)),((7950,50),(7950,4950)),((7950,4950),(50,4950)),((50,4950),(50,50))]
INNER = [((3150,100),(3150,2900)),((3150,2900),(4150,2900)),((4150,2900),(4150,4900)),   # sov/gang
         ((5750,2350),(7900,2350)),((5750,2350),(5750,100)),                            # toalettblokk
         ((5800,1350),(7900,1350)),((6850,1300),(6850,100))]                            # WC-vegger

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg)
        await pg.goto(INDEX); await pg.wait_for_timeout(400)
        await pg.evaluate("DNTTegn.load({name:'Ny',walls:[],types:null})")
        run=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a])
        for c,a in CMDS: await run(c,a)
        ow=[]
        for a,bb in YTTER: ow.append(await run('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'yv96','height':2100,'base':-270}))
        iw=[]
        for a,bb in INNER: iw.append(await run('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':bb[0],'y':bb[1]},'type':'iv96','height':2100,'base':0}))
        S,E,N,Wv = ow
        big={'op':'side','sashes':2,'mx':0,'my':1,'frame':60}
        small={'op':'side','sashes':1,'mx':0,'my':0,'frame':50}
        win=lambda wall,off,w,h,sill,ww: run('addOpening',{'wall':wall,'kind':'window','offset':off,'width':w,'height':h,'sill':sill,'win':ww})
        door=lambda wall,off,w,hand,swing: run('addOpening',{'wall':wall,'kind':'door','offset':off,'width':w,'height':2000,'sill':0,'hand':hand,'swing':swing,'door':{'style':'tett'}})
        await win(S,1450,980,980,860,big); await win(S,4900,980,980,860,big)
        await win(S,6250,380,480,1360,small); await win(S,7350,380,480,1360,small)
        await win(N,5950,980,980,860,big); await win(N,3000,980,980,860,big)
        await door(E,2895,900,'R',-1); await door(E,1795,800,'R',-1)       # 9x20 og 8x20, hengslet mot nord, slår ut
        await door(iw[0],2195,800,'R',-1)                                   # 8x20 sov, slår inn i 100
        await door(iw[5],495,700,'L',1); await door(iw[5],1605,700,'R',1)   # 7x20 WC
        roof=await run('addRoof',{'wall':S,'kind':'gable','pitch':20,'ridge':'long','over':{'eave':400,'g1':300,'g2':650},'thick':160,'mat':'papp'})
        for y in (50,4950): await run('addPost',{'kind':'post','round':1,'x':8450,'y':y,'w':100,'d':100,'z0':-270,'z1':2100})
        top=await pg.evaluate("(()=>{const m=DNTTegn.model();return m})()")
        await run('addPost',{'kind':'pipe','x':2310,'y':1300,'dia':150,'z0':700,'z1':3700})
        for (x,y,s,h) in [(1600,2150,'101 Sov',220),(5200,2050,'100',220),(6480,3880,'Ved',220),(4400,800,'Proviant',200),(6300,700,'WC',180),(7380,700,'WC',180)]:
            await run('addText',{'x':x,'y':y,'s':s,'h':h})
        # overordnede mål festet til ytterhjørnene (følger modellen)
        await run('addDim',{'kind':'lin','mode':'a','p1':{'x':0,'y':0,'ref':{'wp':S,'i':3}},'p2':{'x':8000,'y':0,'ref':{'wp':S,'i':2}},'off':-1300})
        await run('addDim',{'kind':'lin','mode':'a','p1':{'x':0,'y':5000,'ref':{'wp':Wv,'i':3}},'p2':{'x':0,'y':0,'ref':{'wp':Wv,'i':2}},'off':-1000})
        m=await pg.evaluate('DNTTegn.model()')
        json.dump(m, open(os.path.join(OUT,'slettningsbu.dnt.json'),'w'), ensure_ascii=False, indent=1)
        print('vegger',len(m['walls']),'åpninger',len(m['openings']),'tak',len(m['roofs']),'stolper/pipe',len(m['posts']),'tekster',len(m['texts']),'mål',len(m['dims']))
        print('tak', m['roofs'][0]['rect'], m['roofs'][0]['eaveH'])
        print('ERR',errs); await b.close()
asyncio.run(main())
