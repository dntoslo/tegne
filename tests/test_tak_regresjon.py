"""Regresjon for tak uten mønelinje (8. desember 2026): tak som ikke er fløyer, skal gi nøyaktig samme geometri som før tak i vinkel kom.
Referansen (tests/ref/tak_regresjon.json) ble laget med koden før endringen: python tests/test_tak_regresjon.py --lag
Sammenligner flatene fra sceneFaces, de synlige linjene (hlr) mot fire retninger, 3D-nettene, tegningsarkene (SVG og DXF) og IFC
(uten GUID og tidsstempel) for Slettningsbu, Utebod og noen egne tak (saltak, pulttak, flatt, to tak som overlapper, tak uten vegger,
tak i 2. etasje og et rotert hus). Gulvplaten under 1. etasje i 3D er ikke med (endret 8. desember 2026, test i test_gulvplate_3d.py):
mesh_uten_plate i referansen er regnet med koden før endringen, uten plata."""
import asyncio, hashlib, json, os, re, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
REF=os.path.join(ROOT,'tests','ref','tak_regresjon.json')
HOOK=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','tests','ref','geo_hook.js')
LAG='--lag' in sys.argv
H=lambda s: hashlib.sha1(s.encode('utf-8')).hexdigest()

async def build_models(pg):
    """Egne tak bygd gjennom API-et (id-ene lagres i referansen, så testen laster de samme modellene)."""
    R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a])
    out={}
    async def box(x0,y0,x1,y1,h=2400):
        ids=[]
        for a,b in [((x0,y0),(x1,y0)),((x1,y0),(x1,y1)),((x1,y1),(x0,y1)),((x0,y1),(x0,y0))]:
            ids.append(await R('addWall',{'a':{'x':a[0],'y':a[1]},'b':{'x':b[0],'y':b[1]},'type':'yv','height':h}))
        return ids
    async def fresh(n):
        await pg.evaluate("n=>DNTTegn.load({name:n,walls:[],types:null})",n)
    await fresh('Tre tak')
    w1=await box(0,0,5000,4000); w2=await box(8000,0,13000,4000); w3=await box(16000,0,21000,4000)
    await R('addRoof',{'wall':w1[0],'kind':'gable','pitch':30})
    await R('addRoof',{'wall':w2[0],'kind':'shed','pitch':10,'hi':0})
    await R('addRoof',{'wall':w3[0],'kind':'flat','thick':300})
    out['tre_tak']=await pg.evaluate('DNTTegn.model()')
    await fresh('To tak som overlapper')
    a=await box(0,0,8000,6000); b=await box(8000,1000,12000,5000,2200)
    await R('addRoof',{'wall':a[0],'kind':'gable','pitch':27})
    await R('addRoof',{'walls':b,'kind':'gable','pitch':35,'ridge':'short'})
    out['overlapp']=await pg.evaluate('DNTTegn.model()')
    await fresh('Tak uten vegger')
    c=await box(0,0,6000,4000)
    await R('addRoof',{'wall':c[0],'kind':'gable','pitch':25})
    await R('delete',{'ids':c})
    d=await box(8000,0,12000,3000)
    await R('addRoof',{'wall':d[0],'kind':'shed','pitch':12})
    await R('delete',{'ids':d})
    out['uten_vegger']=await pg.evaluate('DNTTegn.model()')
    await fresh('To etasjer')
    e=await box(0,0,7000,5000)
    await R('addRoof',{'wall':e[0],'kind':'gable','pitch':33})
    await R('addLevel',{'z':2700})
    out['to_etasjer']=await pg.evaluate('DNTTegn.model()')
    await fresh('Rotert hus')
    import math
    c37,s37=math.cos(math.radians(37)),math.sin(math.radians(37))
    P=[(0,0),(7000,0),(7000,4500),(0,4500)]
    P=[(round(x*c37-y*s37,1),round(x*s37+y*c37,1)) for x,y in P]
    ids=[]
    for i in range(4):
        a_,b_=P[i],P[(i+1)%4]
        ids.append(await R('addWall',{'a':{'x':a_[0],'y':a_[1]},'b':{'x':b_[0],'y':b_[1]},'type':'yv','height':2400}))
    await R('addRoof',{'wall':ids[0],'kind':'gable','pitch':27})
    out['rotert']=await pg.evaluate('DNTTegn.model()')
    return out

async def snap(pg):
    g=await pg.evaluate('DNTTegn._geo()')
    sheets=await pg.evaluate('DNTTegn.sheets().map(s=>s.svg)')
    dxf=await pg.evaluate('DNTTegn.toDXF()')
    ifc=await pg.evaluate('DNTTegn.toIFC()')
    ifc=re.sub(r"'[0-9A-Za-z_$]{22}'","'G'",ifc); ifc=re.sub(r"FILE_NAME\([^;]*;","FILE_NAME;",ifc)
    return {'faces':{k:H('\n'.join(v)) for k,v in g['faces'].items()},'hlr':{k:H('\n'.join(v)) for k,v in g['hlr'].items()},
            'nfaces':{k:len(v) for k,v in g['faces'].items()},'nhlr':{k:len(v) for k,v in g['hlr'].items()},
            'mesh':H('\n'.join(g['mesh'])),'nmesh':len(g['mesh']),'sheets':H('\n'.join(sheets)),'dxf':H(dxf),'ifc':H(ifc),
            'detail':{'hlr':g['hlr'],'faces':g['faces']}}

async def main():
    url=INDEX
    if LAG:
        src=open(os.path.join(ROOT,'index.html'),encoding='utf-8').read()
        if '_geo=' not in src:
            hook=open(HOOK,encoding='utf-8').read()
            i=src.rindex('\n}\n</script>')
            src=src[:i]+'\n'+hook+src[i:]
            p=os.path.join(OUT,'ref_index.html'); open(p,'w',encoding='utf-8',newline='\n').write(src)
            url='file://'+p+'?eksempel'
    async with async_playwright() as p:
        b=await p.chromium.launch(**launch_args())
        pg=await b.new_page(viewport={'width':1500,'height':900})
        # tegningshodet viser dagens dato når datoen er tom: lås datoen til den referansen ble laget med (8. desember 2026),
        # ellers feiler arket og DXF fra dagen etter. Date.now og new Date(tall) er uendret.
        await pg.add_init_script("(()=>{const R=Date;class D extends R{constructor(...a){a.length?super(...a):super(2026,11,8,12)}}D.now=R.now;D.UTC=R.UTC;D.parse=R.parse;window.Date=D})()")
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(url); await pg.wait_for_timeout(500)
        if LAG:
            models={'slettningsbu':await pg.evaluate('DNTTegn.example()'),
                    'utebod':json.load(open(os.path.join(ROOT,'eksempler','Utebod.dnt.json'),encoding='utf-8'))}
            if os.path.exists(REF) and '--nye' not in sys.argv:
                models=json.load(open(REF,encoding='utf-8'))['models']
            else: models.update(await build_models(pg))
            ref={'models':models,'snap':{}}
            for k,m in models.items():
                await pg.evaluate('m=>DNTTegn.load(m)',m); await pg.wait_for_timeout(50)
                ref['snap'][k]=await snap(pg); ref['snap'][k]['mesh_uten_plate']=ref['snap'][k]['mesh']; ref['snap'][k]['nmesh_uten_plate']=ref['snap'][k]['nmesh']
            os.makedirs(os.path.dirname(REF),exist_ok=True)
            json.dump(ref,open(REF,'w',encoding='utf-8'),ensure_ascii=False)
            print('Referanse lagret:',REF,{k:v['nmesh'] for k,v in ref['snap'].items()},errs)
            await b.close(); return
        ref=json.load(open(REF,encoding='utf-8'))
        for k,m in ref['models'].items():
            await pg.evaluate('m=>DNTTegn.load(m)',m); await pg.wait_for_timeout(50)
            s=await snap(pg); r=ref['snap'][k]
            for part in ['faces','hlr']:
                for d in r[part]:
                    same=s[part][d]==r[part][d]
                    if not same:
                        a=set(r['detail'][part][d]); bb=set(s['detail'][part][d])
                        print('   ',k,part,d,'mangler',list(a-bb)[:3],'nye',list(bb-a)[:3])
                    ok(same,f'{k}: {part} mot {d} som før ({r["n"+part][d]} stk)')
            # gulvplaten under 1. etasje følger ytterkanten fra 8. desember 2026 (floorPlates3D) og ligger utenfor mesh i _geo.
            # mesh_uten_plate ble regnet med koden før endringen, uten gulvplata (som er den eneste forskjellen fra mesh).
            rm,rn=(r['mesh_uten_plate'],r['nmesh_uten_plate']) if 'mesh_uten_plate' in r else (r['mesh'],r['nmesh'])
            ok(s['mesh']==rm,f'{k}: 3D som før, uten gulvplata ({rn} deler, nå {s["nmesh"]})')
            ok(s['sheets']==r['sheets'],f'{k}: tegningsarkene (SVG) som før')
            ok(s['dxf']==r['dxf'],f'{k}: DXF som før')
            ok(s['ifc']==r['ifc'],f'{k}: IFC som før (uten GUID)')
        ok(not errs,'ingen sidefeil '+str(errs[:3]))
        await b.close()
asyncio.run(main())
