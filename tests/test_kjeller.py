"""Kjeller: etasje under 1. etasje (9. desember 2026). addLevel {below:1}, «Ny etasje under» i etasjelista og Prosjekt,
romnummer 001, 002 …, fundamentet under den nederste etasjen, høyder, sletting, ark (plan per etasje, koter, fasader over terreng), 3D og IFC."""
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width':1500,'height':950})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(1600)
        ev=lambda s,a=None: pg.evaluate(s,a)
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a]); Mo=lambda: pg.evaluate('DNTTegn.model()')
        async def RE(c,a):
            try: await R(c,a); return None
            except Exception as e: return str(e)
        lv=lambda m,i: [l for l in m['levels'] if l['id']==i][0]
        m0=await Mo(); ext1=[w for w in m0['walls'] if w['type']=='yv96']
        ok(len(m0['levels'])==1 and m0['levels'][0]['id']=='L1', 'eksempelet har bare 1. etasje')

        # ---- ny etasje under: kopi av ytterveggene som grunnmur, etasjeskiller i gulvet i 1. etasje ----
        k=await R('addLevel',{'below':1}); m=await Mo(); note=await ev('DNTTegn.note()')
        ok([l['id'] for l in m['levels']]==[k,'L1'], f"kjelleren ligger først i M.levels (nedenfra og opp): {[l['id'] for l in m['levels']]}")
        K=lv(m,k); ok(K['name']=='Kjeller' and K['z']==-2650 and lv(m,'L1')['z']==0, f"Kjeller på -2650 (2400 + etasjeskiller 250), 1. etasje fortsatt 0: {m['levels']}")
        kw=[w for w in m['walls'] if w['lvl']==k]
        ok(len(kw)==4 and all(w['type']=='gm' and w['base']==0 for w in kw), f"fire yttervegger kopiert som grunnmur gm: {[(w['type'],w['base'],w['height']) for w in kw]}")
        ok(all(w['height']==2380 for w in kw), f"kjellerveggene går opp til underkant av veggene over (base -270): {[w['height'] for w in kw]}")
        sl=[s for s in m['slabs'] if s['lvl']=='L1']
        ok(len(sl)==1 and sl[0]['edge']=='inner' and set(sl[0]['walls'])=={w['id'] for w in kw}, f"etasjeskiller i gulvet i 1. etasje, innenfor kjellerveggene: {sl}")
        si=await ev('id=>DNTTegn.slab(id)',sl[0]['id']); ok(si['top']==0 and si['bot']==-250, f"etasjeskilleren fra -250 til 0: {si['top']}, {si['bot']}")
        ok('Kjeller er lagt under 1. etasje' in note and 'Grunnmur' in note, f'melding: {note}')
        ok(await ev('DNTTegn.level()')=='L1', 'kommandoen bytter ikke etasje på skjermen')
        rk=[r for r in m['rooms'] if r['lvl']==k]; ok([r['nr'] for r in rk]==['001'], f"rommet i kjelleren får nummer 001: {[r['nr'] for r in rk]}")
        ok(sorted(r['nr'] for r in m['rooms'] if r['lvl']=='L1')==sorted(r['nr'] for r in m0['rooms']), 'romnumrene i 1. etasje er uendret')
        # skillevegg i kjelleren: to rom, 001 og 002
        await ev('id=>DNTTegn.level(id)',k)
        await R('addWall',{'a':{'x':4000,'y':50},'b':{'x':4000,'y':4950},'type':'iv96'}); m=await Mo()
        ok(sorted(r['nr'] for r in m['rooms'] if r['lvl']==k)==['001','002'], f"to rom i kjelleren: {[r['nr'] for r in m['rooms'] if r['lvl']==k]}")
        ok(len([w for w in m['walls'] if w['lvl']=='L1'])==len([w for w in m0['walls']]), 'den nye veggen havner i kjelleren')

        # ---- fundamentet ligger under den nederste etasjen ----
        fid=await R('addFound',{'kind':'ring'}); m=await Mo(); f=[x for x in m['found'] if x['id']==fid][0]
        ok(all(lv(m,[w for w in m['walls'] if w['id']==x][0]['lvl'])['id']==k for x in f['walls']), 'addFound uten vegger legger ringmuren under kjelleren')
        fi=await ev('id=>DNTTegn.foundation(id)',fid); ok(fi['top']==-2650 and fi['bot']==-3050, f"ringmuren under kjellergulvet (-2650 til -3050, depth 400 under overkant): {fi['top']}, {fi['bot']}")
        await ev("DNTTegn.mainView('found')"); ok(await ev('DNTTegn.level()')==k, 'fundamentvisningen viser kjelleren'); await ev("DNTTegn.mainView('plan')")

        # ---- høyden på kjelleren: etasjen over står i ro, veggene i kjelleren strekkes ----
        await R('updateLevel',{'id':k,'z':-3000}); m=await Mo()
        ok(lv(m,k)['z']==-3000 and lv(m,'L1')['z']==0, f"kjelleren på -3000, 1. etasje fortsatt 0: {m['levels']}")
        ok(all(w['height']==2730 for w in m['walls'] if w['lvl']==k and w['type']=='gm'), f"kjellerveggene strekkes 350 mm: {[w['height'] for w in m['walls'] if w['lvl']==k]}")
        fi=await ev('id=>DNTTegn.foundation(id)',fid); ok(fi['top']==-3000, f"fundamentet følger kjellerveggene ned: {fi['top']}")
        ok((await RE('updateLevel',{'id':k,'z':200})) is not None, 'kjelleren kan ikke flyttes over nullpunktet')
        ok((await RE('updateLevel',{'id':k,'z':-300})) is not None, 'kjelleren må ligge minst 500 mm under etasjen over')
        e=await RE('updateLevel',{'id':'L1','z':-100}); ok(e is not None and 'nullpunktet' in e, f'gulvet i 1. etasje kan fortsatt ikke flyttes: {e}')
        await R('updateLevel',{'id':k,'z':-2650}); m=await Mo(); ok(all(w['height']==2380 for w in m['walls'] if w['lvl']==k and w['type']=='gm'), 'tilbake til -2650')

        # ---- etasje over: navn og romnummer regnes fra 1. etasje ----
        l2=await R('addLevel',{}); m=await Mo(); L2=lv(m,l2)
        ok(L2['name']=='2. etasje' and [l['id'] for l in m['levels']]==[k,'L1',l2], f"ny etasje over heter 2. etasje (kjelleren telles ikke): {L2}")
        ok([r['nr'] for r in m['rooms'] if r['lvl']==l2]==['201'], f"rom i 2. etasje får 201: {[r['nr'] for r in m['rooms'] if r['lvl']==l2]}")

        # ---- påtegning: planen for 1. etasje heter fortsatt «plan» ----
        an=await R('addAnnot',{'view':'plan','kind':'text','p':{'x':1000,'y':1000},'s':'Merknad 1. etasje'})
        sh=await ev('DNTTegn.sheets()'); views=[p['view'] for s in sh for p in s['place']]; svg=''.join(s['svg'] for s in sh)
        ok(views[:3]==['plan-'+k,'plan','plan-'+l2], f"en plan per etasje, nedenfra: {views[:3]}")
        ok('PLAN KJELLER' in svg and 'PLAN 1. ETASJE' in svg, 'plantitlene har etasjenavnet')
        ok('-2,65 Gulv Kjeller' in svg and '±0,00 Gulv 1. etasje' in svg, 'koter for kjellergulvet og 1. etasje')
        ok(svg.count('Merknad 1. etasje')==1, 'påtegningen står én gang (i planen for 1. etasje)')

        # ---- fasadene: bare det som er over terreng ----
        g=(await Mo())['site']['ground']
        L=await ev("DNTTegn._facade({x:0,y:-1})"); body=[s for s in L if s[2] not in ('TERRENG','MAAL')]
        zmin=min(min(s[0][1],s[1][1]) for s in body)
        ok(abs(zmin-g)<0.5, f"fasaden viser ikke kjellerveggene under terreng ({g}): laveste strek {zmin}")
        cut=await ev("(()=>{const s=DNTTegn.sheets();return s.flatMap(x=>x.place).find(p=>p.view==='snitt')})()")
        ok(cut is not None, 'snittet er med')

        # ---- 3D: gulvplata under den nederste etasjen ----
        await ev("DNTTegn.view('3d')"); await pg.wait_for_timeout(400)
        geo=await ev('DNTTegn._geo()'); ys=[float(pt.split(',')[1]) for fl in geo['floor'] for pt in fl.split(':')[2].split(' ')]
        ok(ys and abs(max(ys)+2650)<0.6 and abs(min(ys)+2800)<0.6, f"gulvplata ligger under kjellergulvet (-2650 til -2800): {max(ys) if ys else None}, {min(ys) if ys else None}")

        # ---- trapp fra kjelleren opp til 1. etasje ----
        st=await R('addStair',{'x':1500,'y':1200,'ang':0,'lvl':k}); m=await Mo(); S=[x for x in m['stairs'] if x['id']==st][0]
        ok(S['to']=='L1', f"trappen fra kjelleren går opp til 1. etasje: {S['to']}")
        info=await ev('id=>DNTTegn.stair(id)',st); ok(abs(info['height']-2650)<1 and info['hole'] and info['hole']['lvl']=='L1', f"trappen er 2650 høy med hull i etasjeskilleren: H={info['height']}, hull={bool(info['hole'])}")

        # ---- IFC: etasjene i riktig rekkefølge og høyde ----
        ifc=await ev('DNTTegn.toIFC()'); st_=[l for l in ifc.split('\n') if 'IFCBUILDINGSTOREY' in l]
        ok(len(st_)==3 and "'Kjeller'" in st_[0] and st_[0].rstrip(');').endswith('-2650.') and "'1. etasje'" in st_[1], f'IfcBuildingStorey nedenfra med høyde: {[s[s.find(chr(39)+chr(44))-20:] for s in st_]}')
        with open(os.path.join(OUT,'kjeller.ifc'),'w',encoding='utf-8') as fh: fh.write(ifc)
        try:
            import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom
            fo=ifcopenshell.open(os.path.join(OUT,'kjeller.ifc')); lg=ifcopenshell.validate.json_logger(); ifcopenshell.validate.validate(fo,lg)
            ok(len(lg.statements)==0, f'IFC validering: {len(lg.statements)} feil {lg.statements[:2]}')
            gs=ifcopenshell.geom.settings(); bad=[x.is_a() for x in fo.by_type('IfcProduct') if x.Representation and not ifcopenshell.geom.create_shape(gs,x)]
            ok(not bad, f'alle IFC-produkter har geometri {bad}')
            els=sorted(x.Elevation for x in fo.by_type('IfcBuildingStorey')); ok(els==[-2650.0,0.0,2350.0] or els[0]==-2650.0, f'etasjehøyder i IFC: {els}')
        except ImportError: print('SKIP ifcopenshell')

        # ---- etasje under kjelleren: «2. kjeller», romnummer -101, fundamentet flyttes ned ----
        await R('delete',{'id':st})
        k2=await R('addLevel',{'below':1,'z':-5500}); m=await Mo(); K2=lv(m,k2)
        ok(K2['name']=='2. kjeller' and K2['z']==-5500 and m['levels'][0]['id']==k2, f"etasje under kjelleren: {K2}")
        ok([r['nr'] for r in m['rooms'] if r['lvl']==k2]==['-101'], f"rom under kjelleren får -101: {[r['nr'] for r in m['rooms'] if r['lvl']==k2]}")
        f=[x for x in m['found'] if x['id']==fid][0]
        ok(all([w for w in m['walls'] if w['id']==x][0]['lvl']==k2 for x in f['walls']), 'fundamentet er flyttet ned under 2. kjeller')
        ok('Fundamentet er flyttet ned' in await ev('DNTTegn.note()'), 'meldingen sier at fundamentet er flyttet')
        k2w=[w for w in m['walls'] if w['lvl']==k2]; ok(len(k2w)==4 and all(w['height']==2850-250 or w['height']==2850 for w in k2w), f"veggene i 2. kjeller: {[w['height'] for w in k2w]}")
        # slette den nederste kjelleren: fundamentet flyttes opp igjen
        await R('deleteLevel',{'id':k2}); m=await Mo(); f=[x for x in m['found'] if x['id']==fid]
        ok(f and all([w for w in m['walls'] if w['id']==x][0]['lvl']==k for x in f[0]['walls']), 'sletting av 2. kjeller flytter fundamentet opp under kjelleren')
        ok('Fundamentet er flyttet opp' in await ev('DNTTegn.note()'), f"melding: {await ev('DNTTegn.note()')}")
        fi=await ev('id=>DNTTegn.foundation(id)',fid); ok(fi['top']==-2650, f"fundamentet under kjellergulvet igjen: {fi['top']}")

        # ---- slette kjelleren: fundamentet under 1. etasje, påtegningen står ----
        await R('deleteLevel',{'id':k}); m=await Mo(); f=[x for x in m['found'] if x['id']==fid]
        ok([l['id'] for l in m['levels']]==['L1',l2], f"kjelleren er slettet: {[l['id'] for l in m['levels']]}")
        ok(f and all([w for w in m['walls'] if w['id']==x][0]['lvl']=='L1' for x in f[0]['walls']), 'fundamentet følger veggene i 1. etasje')
        fi=await ev('id=>DNTTegn.foundation(id)',fid); ok(fi['top']==-270, f"fundamentet under veggene i 1. etasje (base -270): {fi['top']}")
        ok([a for a in m['annots'] if a['id']==an][0]['view']=='plan', 'påtegningen i 1. etasje har fortsatt view plan')

        # ---- uten kopi av veggene og uten etasjeskiller, med egen veggtype ----
        await pg.keyboard.press('Control+z'); m=await Mo(); ok(any(l['id']==k for l in m['levels']), 'angre henter kjelleren tilbake')
        await R('deleteLevel',{'id':k}); m=await Mo()
        sl=[s for s in m['slabs'] if s['lvl']=='L1']; ok(len(sl)==1 and sl[0].get('paths'), 'etasjeskilleren blir liggende i 1. etasje som frihånd når kjelleren slettes')
        for s in sl: await R('delete',{'id':s['id']})
        e=await RE('addLevel',{'below':1,'type':'finnesikke'}); ok(e is not None and 'veggtype' in e, f'ukjent veggtype gir feil: {e}')
        e=await RE('addLevel',{'below':1,'z':-200}); ok(e is not None and '500 mm under' in e, f'for høy kjeller gir feil: {e}')
        k3=await R('addLevel',{'below':1,'copyWalls':0,'slab':0}); m=await Mo()
        ok(not [w for w in m['walls'] if w['lvl']==k3] and not [s for s in m['slabs'] if s['lvl']=='L1'] and lv(m,k3)['z']==-2400, f"uten vegger og dekke: z = -2400 ({lv(m,k3)['z']})")
        f=[x for x in m['found'] if x['id']==fid][0]; fi=await ev('id=>DNTTegn.foundation(id)',fid)
        ok(f.get('paths') and fi['top']==-2400-270, f"fundamentet blir frihånd under kjelleren: top {fi['top']}")
        await R('deleteLevel',{'id':k3})
        k4=await R('addLevel',{'below':1,'type':'yv96','thick':300}); m=await Mo()
        ok(all(w['type']=='yv96' for w in m['walls'] if w['lvl']==k4) and lv(m,k4)['z']==-2700, f"veggtype yv96 og etasjeskiller 300: z {lv(m,k4)['z']}")
        await R('deleteLevel',{'id':k4})

        # ---- knappene: etasjelista og Prosjekt ----
        ok(await pg.locator('#lvlSel option[value=__nyu]').count()==1, 'etasjelista har «+ Ny etasje under»')
        await pg.select_option('#lvlSel','__nyu'); await pg.wait_for_timeout(300); m=await Mo()
        kb=m['levels'][0]['id']; ok(m['levels'][0]['z']<0 and await ev('DNTTegn.level()')==kb, 'lista lager kjelleren og viser den')
        await pg.keyboard.press('Control+z'); await ev("DNTTegn.select([])"); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=newlvlb]'); await pg.wait_for_timeout(300); m=await Mo()
        ok(len(m['levels'])==3 and m['levels'][0]['z']<0 and await ev('DNTTegn.level()')==m['levels'][0]['id'], 'knappen «Ny etasje under» i Prosjekt lager kjelleren og viser den')
        await pg.keyboard.press('PageUp'); ok(await ev('DNTTegn.level()')=='L1', 'PgUp går fra kjelleren til 1. etasje')

        # ---- kontrollfunn 9. desember: fundament som ikke hører til huset, terreng i snittet, bare kjeller igjen, koter på fasadene ----
        await ev('DNTTegn.load(DNTTegn.blank())')
        P=[(0,0),(8000,0),(8000,6000),(0,6000)]
        for i in range(4): await R('addWall',{'a':{'x':P[i][0],'y':P[i][1]},'b':{'x':P[(i+1)%4][0],'y':P[(i+1)%4][1]},'type':'yv'})
        lg=await R('addWall',{'a':{'x':9000,'y':-2000},'b':{'x':14000,'y':-2000},'type':'lg','height':1800})
        fr=await R('addFound',{'kind':'ring'}); fs=await R('addFound',{'kind':'stripe','wall':lg})
        ff=await R('addFound',{'kind':'stripe','pts':[{'x':9000,'y':-4000},{'x':14000,'y':-4000}],'top':-100})
        fe=await R('addFound',{'kind':'stripe','pts':[{'x':9000,'y':-5000},{'x':14000,'y':-5000}]})
        fu=await R('addFound',{'kind':'slab','pts':[{'x':500,'y':500},{'x':7500,'y':500},{'x':7500,'y':5500},{'x':500,'y':5500}],'top':-300,'thick':100})
        FI=lambda i: ev('id=>DNTTegn.foundation(id)',i)
        t0={i:(await FI(i))['top'] for i in [fs,ff,fe]}
        kb=await R('addLevel',{'below':1}); m=await Mo()
        ok((await FI(fr))['top']==-2650, 'ringmuren under huset flyttes ned under kjelleren')
        ok([x for x in m['found'] if x['id']==fs][0]['walls']==[lg] and (await FI(fs))['top']==t0[fs], f"stripemuren under leveggen står i ro og følger leveggen: {(await FI(fs))['top']}")
        ok((await FI(ff))['top']==-100 and (await FI(fe))['top']==t0[fe], f"stripemur på frihånd ved siden av huset står i ro: {(await FI(ff))['top']}, {(await FI(fe))['top']}")
        ok((await FI(fu))['top']==-300-2650, f"såle på frihånd under huset flyttes ned: {(await FI(fu))['top']}")
        await R('updateLevel',{'id':kb,'z':-3000})
        ok((await FI(fs))['top']==t0[fs] and (await FI(ff))['top']==-100 and (await FI(fe))['top']==t0[fe], 'ny høyde på kjelleren flytter ikke fundamentet ved siden av')
        ok((await FI(fu))['top']==-300-3000 and (await FI(fr))['top']==-3000, f"fundamentet under kjelleren følger høyden: {(await FI(fu))['top']}, {(await FI(fr))['top']}")
        await R('updateLevel',{'id':kb,'z':-2650})
        await R('deleteLevel',{'id':kb})
        ok((await FI(fs))['top']==t0[fs] and (await FI(ff))['top']==-100 and (await FI(fu))['top']==-300, 'slettes kjelleren, står fundamentet ved siden av i ro, og sålen flyttes opp igjen')
        await pg.keyboard.press('Control+z')
        # terrenget i snitt A-A stopper ved ytterflaten av kjellerveggene (også over en trapp i kjelleren)
        await R('addStair',{'x':1500,'y':1000,'ang':90,'lvl':kb}); await R('setSheet',{'cut':{'dir':'across','pos':1500}})
        g=(await Mo())['site']['ground']; ter=[l for l in await ev('DNTTegn._section()') if l[2]=='TERRENG']
        xs=sorted(x for l in ter for x in (l[0][0],l[1][0]))
        ok(len(ter)==2 and all(l[0][1]==g for l in ter) and abs(xs[2]-xs[1]-6200)<1, f"terrenglinja går ikke gjennom kjelleren (to biter, brudd 6200 mm = ytterflaten av grunnmuren): {ter}")
        # fasadene: ingen kote under terreng når kjelleren er skjult
        fac=await ev('DNTTegn._facade({x:0,y:-1})')
        ok(not [l for l in fac if min(l[0][1],l[1][1])<g-1], 'fasaden har ingen streker eller koter under terreng (Gulv Kjeller er ikke med)')
        # bare kjelleren igjen etter at 1. etasje er slettet
        L1=[l['id'] for l in (await Mo())['levels'] if l['z']==0][0]
        await R('deleteLevel',{'id':L1}); m=await Mo(); ok([l['id'] for l in m['levels']]==[kb], 'bare kjelleren er igjen')
        e=await RE('updateLevel',{'id':kb,'z':-2000}); m=await Mo()
        ok(e is None and lv(m,kb)['z']==-2000 and (await FI(fr))['top']==-2000, f"kjelleren alene kan flyttes, fundamentet følger: {e}")
        e=await RE('updateLevel',{'id':kb,'z':300}); ok(e is not None and 'høyst 0' in e, f'over nullpunktet avvises: {e}')
        e=await RE('addLevel',{'z':500}); ok(e is not None and 'z 0' in e, f'ny etasje over med annen z avvises: {e}')
        nl=await R('addLevel',{}); m=await Mo(); s=await ev('DNTTegn.summary()')
        ok(lv(m,nl)['z']==0 and lv(m,nl)['name']=='1. etasje' and [x['floor'] for x in s['levels']]==[0,1], f"ny etasje over blir 1. etasje på z 0: {m['levels']}")

        # ---- eldre fil: åpnes uendret, 1. etasje vises ----
        old={**m0}; await ev('d=>DNTTegn.load(d)',old); m=await Mo()
        ok(m['levels']==m0['levels'] and m['walls']==m0['walls'] and m['found']==m0['found'] and await ev('DNTTegn.level()')=='L1', 'eldre fil uten kjeller åpnes uendret')
        ok(not errs, f'ingen sidefeil {errs[:3]}')
        await b.close()
asyncio.run(main())
