"""Romskille (9. desember 2026): en linje som deler et rom i egne rom uten vegg (stue, spisestue og kjøkken).
M.roomSplits, addRoomSplit/updateRoomSplit, rom og areal per del, melding når linjen ikke deler, flytt (også med veggen), slett, angre,
markering, panel, verktøyet (J) med mus og tastatur, planen, arket (laget ROMSKILLE i DXF), ikke i 3D og fasader, IfcSpace per del.
Kjør fra repo-roten: python tests/test_romskille.py"""
import asyncio, os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from playwright.async_api import async_playwright

ok = 0; fail = 0
def chk(c, t, v=''):
    global ok, fail
    if c: ok += 1; print('OK  ', t, v)
    else: fail += 1; print('FAIL', t, v)

P = lambda x, y: {'x': x, 'y': y}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**launch_args())
        pg = await b.new_page(viewport={'width': 1500, 'height': 950})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route(pg); await pg.goto(INDEX); await pg.wait_for_timeout(1600)
        ev = pg.evaluate
        await ev("localStorage.removeItem('dnttegn.snap')")
        await ev("DNTTegn.load({name:'Test',walls:[],types:null})")
        await ev("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        R = lambda c, a: ev('([c,a])=>DNTTegn.run(c,a)', [c, a]); Mo = lambda: ev('DNTTegn.model()')
        async def err(c, a):
            try: await R(c, a); return None
            except Exception as e: return str(e)
        rooms = lambda: ev("DNTTegn.model().rooms.map(r=>{const s=DNTTegn.summary().levels.flatMap(l=>l.rooms).find(q=>q.id===r.id);return{id:r.id,nr:r.nr,name:r.name,m2:s&&s.m2,x:r.x,y:r.y}})")
        note = lambda: ev('DNTTegn.note()')
        # hus 8 x 5 m på senterlinjen, yttervegg 250 (innvendig 7750 x 4750)
        ws = []
        for a, bb in [((0, 0), (8000, 0)), ((8000, 0), (8000, 5000)), ((8000, 5000), (0, 5000)), ((0, 5000), (0, 0))]:
            ws.append(await R('addWall', {'a': P(*a), 'b': P(*bb), 'type': 'yv', 'height': 2400}))
        await R('addRoof', {'kind': 'gable', 'pitch': 30})
        await ev('DNTTegn.fit()'); await pg.wait_for_timeout(150)
        rs = await rooms()
        chk(len(rs) == 1, 'ett rom før romskillet', rs)
        a0 = rs[0]['m2']
        await R('updateRoom', {'id': rs[0]['id'], 'name': 'Stue'})
        fac0 = await ev("DNTTegn._facade({x:0,y:-1}).length")
        ifc0 = await ev('DNTTegn.toIFC()')
        dxf0 = await ev('DNTTegn.toDXF()')
        chk('ROMSKILLE' not in dxf0, 'DXF uten romskille har ikke laget ROMSKILLE')

        # --- API: linje fra veggflate til veggflate midt gjennom rommet (rompunktet ligger på linjen) ---
        k1 = await R('addRoomSplit', {'pts': [P(4000, 125), P(4000, 4875)]})
        chk(k1.startswith('k'), 'addRoomSplit gir id k…', k1)
        chk(not await note(), 'ingen melding når romskillet deler rommet', await note())
        rs = await rooms()
        chk(len(rs) == 2, 'to rom etter romskillet', rs)
        chk(sorted(r['nr'] for r in rs) == ['101', '102'], 'rommene har nummer 101 og 102', [r['nr'] for r in rs])
        chk(sum(1 for r in rs if r['name'] == 'Stue') == 1, 'navnet Stue er beholdt i den ene delen (punktet lå på linjen)', rs)
        chk(abs(sum(r['m2'] for r in rs) - a0) < 0.02, 'arealene til sammen er arealet av hele rommet', (a0, [r['m2'] for r in rs]))
        chk(all(abs(r['m2'] - a0 / 2) < 0.02 for r in rs), 'hver del har halve arealet', [r['m2'] for r in rs])
        inf = await ev('id=>DNTTegn.roomSplit(id)', k1)
        chk(inf['deler'] and len(inf['rom']) == 2 and inf['length'] == 4750 and not inf['closed'], 'roomSplit: deler, to rom, lengde 4750', inf)
        r1 = await ev('DNTTegn.roomAt(2000,2500)'); r2 = await ev('DNTTegn.roomAt(6000,2500)')
        chk(r1 and r2 and r1 != r2, 'roomAt gir hvert sitt rom på hver side', (r1, r2))
        summ = await ev('DNTTegn.summary()')
        chk(summ['levels'][0]['roomSplits'] == 1, 'summary teller romskillene', summ['levels'][0])

        # --- linje som ikke når fram: melding, ingen deling ---
        k2 = await R('addRoomSplit', {'pts': [P(125, 2500), P(3000, 2500)]})
        n = await note()
        chk('deler ikke' in n and 'vegg til vegg' in n, 'melding når romskillet ikke når fram', n)
        chk(len(await rooms()) == 2, 'fortsatt to rom', len(await rooms()))
        inf2 = await ev('id=>DNTTegn.roomSplit(id)', k2)
        chk(not inf2['deler'], 'roomSplit: deler ikke', inf2)
        # forlenget til romskillet: tre rom
        await R('updateRoomSplit', {'id': k2, 'pts': [P(125, 2500), P(4000, 2500)]})
        chk(not await note(), 'ingen melding når linjen når et annet romskille', await note())
        rs = await rooms()
        chk(len(rs) == 3, 'tre rom med romskille til romskille (T)', [(r['nr'], r['m2']) for r in rs])
        chk(len(set(r['nr'] for r in rs)) == 3, 'tre ulike romnummer', [r['nr'] for r in rs])
        # punkt på senterlinjen i veggen virker også
        k3 = await R('addRoomSplit', {'pts': [P(6000, 0), P(6000, 5000)]})
        chk(len(await rooms()) == 4, 'romskille fra senterlinje til senterlinje deler også', len(await rooms()))
        await R('delete', {'id': k3})
        chk(len(await rooms()) == 3, 'slett romskillet: rommene slås sammen igjen', len(await rooms()))

        # --- lukket sone midt i rommet ---
        k4 = await R('addRoomSplit', {'pts': [P(5000, 1000), P(7000, 1000), P(7000, 2000), P(5000, 2000), P(5000, 1000)]})
        rs = await rooms(); inf4 = await ev('id=>DNTTegn.roomSplit(id)', k4)
        chk(len(rs) == 4 and inf4['closed'] and inf4['deler'], 'lukket sone blir et eget rom', (len(rs), inf4))
        zone = await ev('DNTTegn.roomAt(6000,1500)')
        zr = [r for r in rs if r['id'] == zone]
        chk(zr and abs(zr[0]['m2'] - 2.0) < 0.02, 'sonen er 2 m²', zr)
        await R('delete', {'id': k4})

        # --- feil ---
        e = await err('addRoomSplit', {'pts': [P(0, 0)]}); chk(e and 'minst 2 punkter' in e, 'ett punkt gir feil', e)
        e = await err('addRoomSplit', {'pts': [P(0, 0), P(50, 0)]}); chk(e and 'for kort' in e, 'for kort gir feil', e)
        e = await err('addRoomSplit', {'pts': [P(0, 0), P(500, 0), P(0, 0)]}); chk(e and 'minst 3 hjørner' in e, 'lukket med to hjørner gir feil', e)
        e = await err('addRoomSplit', {'pts': [P(0, 0), {'x': 'a', 'y': 1}]}); chk(e and '{x, y}' in e, 'ugyldig punkt gir feil', e)
        e = await err('addRoomSplit', {'pts': [P(0, 0), P(500, 0)], 'lvl': 'L9'}); chk(e and 'Fant ikke etasje' in e, 'ukjent etasje gir feil', e)
        e = await err('updateRoomSplit', {'id': 'kfinnes', 'pts': [P(0, 0), P(500, 0)]}); chk(e and 'Fant ikke romskille' in e, 'ukjent id gir feil', e)
        e = await err('addRoomSplit', {}); chk(e and 'mangler pts' in e, 'API: pts er påkrevd', e)
        await ev("DNTTegn.run('addRoomSplit',{pts:[{x:4000,y:3000},{x:7875,y:3000}],foo:1})")
        w = await ev('DNTTegn.last()')
        chk(any('foo' in x for x in w['advarsler']), 'API: ukjent argument gir advarsel', w)
        await ev('DNTTegn.undo()')
        chk('addRoomSplit' in await ev('DNTTegn.commands') and 'updateRoomSplit' in await ev('DNTTegn.commands'), 'kommandoene finnes i DNTTegn.commands')
        args = await ev('DNTTegn.args()')
        chk(args['addRoomSplit'] == 'pts!,lvl' and args['updateRoomSplit'] == 'id!,pts', 'CMD_ARGS', (args.get('addRoomSplit'), args.get('updateRoomSplit')))

        # --- flytt, angre ---
        h0 = await ev('DNTTegn.model()')
        await R('moveSelection', {'ids': [k1], 'dx': 500, 'dy': 0})
        s1 = (await ev('id=>DNTTegn.model().roomSplits.find(s=>s.id===id)', k1))['pts']
        chk(s1[0]['x'] == 4500 and s1[1]['x'] == 4500, 'moveSelection flytter romskillet', s1)
        s2 = (await ev('id=>DNTTegn.model().roomSplits.find(s=>s.id===id)', k2))['pts']
        chk(s2[1]['x'] == 4500 and s2[0]['x'] == 125, 'romskillet som sluttet på det flyttede, følger etter langs sin egen retning', s2)
        chk(len(await rooms()) == 3, 'fortsatt tre rom etter at romskillet er flyttet', len(await rooms()))
        await ev('DNTTegn.undo()')
        chk((await ev('id=>DNTTegn.model().roomSplits.find(s=>s.id===id)', k1))['pts'][0]['x'] == 4000, 'angre setter romskillet tilbake')
        # en vegg som flyttes, tar med enden av romskillet (på tvers av veggen)
        await R('moveWall', {'id': ws[2], 'dx': 0, 'dy': 600})
        s1 = (await ev('id=>DNTTegn.model().roomSplits.find(s=>s.id===id)', k1))['pts']
        chk(s1[1]['y'] == 5475 and s1[0]['y'] == 125 and s1[1]['x'] == 4000, 'enden i nordveggen følger veggen', s1)
        chk(len(await rooms()) == 3, 'rommene er fortsatt delt etter at veggen er flyttet', len(await rooms()))
        await R('moveWall', {'id': ws[2], 'dx': 300, 'dy': 0})
        s1 = (await ev('id=>DNTTegn.model().roomSplits.find(s=>s.id===id)', k1))['pts']
        chk(s1[1]['x'] == 4000, 'vegg flyttet langs seg selv: enden står', s1)
        await ev('DNTTegn.undo()'); await ev('DNTTegn.undo()')
        # rotateSelection
        await R('rotateSelection', {'ids': [k1], 'angle': 90, 'pivot': P(4000, 2500)})
        s1 = (await ev('id=>DNTTegn.model().roomSplits.find(s=>s.id===id)', k1))['pts']
        chk(abs(s1[0]['x'] - 6375) < 0.2 and abs(s1[0]['y'] - 2500) < 0.2, 'rotateSelection dreier romskillet', s1)
        await ev('DNTTegn.undo()')
        m = await Mo()
        chk(m['roomSplits'] == h0['roomSplits'], 'modellen er som før etter angre', m['roomSplits'])

        # --- plan, markering, panel ---
        await ev("DNTTegn.select([])")
        S = lambda x, y: ev('p=>DNTTegn._toS(p)', P(x, y))
        async def clk(x, y):
            s = await S(x, y); await pg.mouse.move(s['x'], s['y'], steps=2); await pg.mouse.click(s['x'], s['y']); await pg.wait_for_timeout(70)
        await pg.keyboard.press('Space')
        await clk(4000, 1200)
        sel = await ev('DNTTegn.selection()')
        chk(sel == [k1], 'klikk på linjen velger romskillet', sel)
        ph = await ev("document.querySelector('#props').innerText")
        chk('Romskille' in ph and 'Deler rommet' in ph, 'panelet for romskillet', ph[:160])
        # endre et punkt i panelet
        inp = pg.locator('#props [data-f="pts.0.x"]')
        await inp.fill('3800'); await inp.press('Enter'); await pg.wait_for_timeout(100)
        s1 = (await ev('id=>DNTTegn.model().roomSplits.find(s=>s.id===id)', k1))['pts']
        chk(s1[0]['x'] == 3800 and s1[1]['x'] == 4000, 'punktet er endret fra panelet', s1)
        await ev('DNTTegn.undo()')
        # Delete sletter
        await ev("DNTTegn.select([arguments[0]])".replace('arguments[0]', repr(k1)))
        await pg.mouse.move(5, 300)
        await pg.keyboard.press('Delete'); await pg.wait_for_timeout(80)
        chk(not any(s['id'] == k1 for s in (await Mo())['roomSplits']), 'Delete sletter det valgte romskillet')
        rs = await rooms()
        chk(len(rs) == 1 and rs[0]['name'] == 'Stue', 'ett rom igjen, med navnet Stue', rs)
        await ev('DNTTegn.undo()')
        chk(len(await rooms()) == 3, 'angre henter romskillet og rommene tilbake', len(await rooms()))
        # vindusmarkering (venstre mot høyre rundt hele linjen) og Ctrl+A
        a = await S(3800, 5200); bb = await S(4200, -200)
        await pg.mouse.move(a['x'], a['y']); await pg.mouse.down(); await pg.mouse.move(bb['x'], bb['y'], steps=5); await pg.mouse.up(); await pg.wait_for_timeout(80)
        sel = await ev('DNTTegn.selection()')
        chk(k1 in sel, 'vindusmarkering tar med romskillet', sel)
        await pg.keyboard.press('Control+a'); await pg.wait_for_timeout(50)
        sel = await ev('DNTTegn.selection()')
        chk(k1 in sel and k2 in sel, 'Ctrl+A tar med romskillene', len(sel))
        await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape')

        # --- verktøyet (J) med mus og tastatur ---
        await pg.keyboard.press('j'); await pg.wait_for_timeout(60)
        chk(await ev("document.querySelector('#tools [data-t=rsplit]').classList.contains('on')"), 'J velger romskilleverktøyet')
        hud = await ev("document.querySelector('#hud').textContent")
        chk('Romskille' in hud, 'statuslinjen forklarer verktøyet', hud)
        n0 = len((await Mo())['roomSplits'])
        # fra sørveggens innerflate rett opp, skrevet lengde 4750 med piltast låst loddrett
        await clk(6500, 125)
        chk(await ev('DNTTegn.busy()') == 'tegner romskille', 'busy() mens romskillet tegnes', await ev('DNTTegn.busy()'))
        s = await S(6500, 2000); await pg.mouse.move(s['x'], s['y'], steps=3)
        await pg.keyboard.press('ArrowUp')
        for ch in '4750': await pg.keyboard.press(ch)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(50)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        m = await Mo()
        chk(len(m['roomSplits']) == n0 + 1, 'Enter avslutter og lager romskillet', len(m['roomSplits']))
        new = m['roomSplits'][-1]
        chk(new['pts'] == [P(6500, 125), P(6500, 4875)], 'punktene fra klikk, piltast og skrevet lengde', new['pts'])
        chk(len(await rooms()) == 4, 'fire rom', len(await rooms()))
        chk(await ev("document.querySelector('#tools [data-t=rsplit]').classList.contains('on')"), 'verktøyet står etter linjen (som veggkjeden)')
        await ev('DNTTegn.undo()')
        # Backspace tar bort siste punkt, Esc avslutter, ett punkt forkastes
        await clk(6500, 125); await clk(6500, 3000)
        await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(50)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(80)
        chk(len((await Mo())['roomSplits']) == n0, 'Backspace og Esc med ett punkt: ingenting lages', len((await Mo())['roomSplits']))
        # festing til veggflaten og dobbeltklikk avslutter
        s0 = await S(6500, 140); s1_ = await S(6500, 4860)
        await pg.mouse.move(s0['x'], s0['y'], steps=2); await pg.mouse.click(s0['x'], s0['y']); await pg.wait_for_timeout(60)
        await pg.mouse.move(s1_['x'], s1_['y'], steps=3); await pg.mouse.dblclick(s1_['x'], s1_['y']); await pg.wait_for_timeout(120)
        m = await Mo()
        chk(len(m['roomSplits']) == n0 + 1 and len(m['roomSplits'][-1]['pts']) == 2, 'dobbeltklikk avslutter', m['roomSplits'][-1]['pts'] if m['roomSplits'] else None)
        chk(len(await rooms()) == 4, 'linjen festet seg til veggflatene og deler rommet', m['roomSplits'][-1]['pts'])
        t = await ev("(document.querySelector('#toast')||{}).textContent||''")
        chk('delt' in t, 'melding om at rommet er delt', t)
        await ev('DNTTegn.undo()')
        # Ctrl+Z midt i linjen tar bort siste punkt
        await clk(6500, 125); await clk(6500, 3000)
        await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(50)
        chk(await ev('DNTTegn.busy()') == 'tegner romskille', 'Ctrl+Z tar bort siste punkt (første står)')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(50)
        chk(await ev('DNTTegn.busy()') == '', 'Esc avslutter')
        # bytte verktøy midt i linjen fullfører den
        await clk(6500, 125); await clk(6500, 4875)
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(80)
        chk(len((await Mo())['roomSplits']) == n0 + 1, 'mellomrom fullfører linjen og går til Velg', len((await Mo())['roomSplits']))
        await ev('DNTTegn.undo()')

        # --- arket, DXF, 3D, fasader, IFC ---
        await ev('DNTTegn.select([])')
        L = await ev("DNTTegn.sheets()[0].svg")
        chk(L.count('101') >= 1 and '102' in L and '103' in L, 'romtekstene for delene på arket', [x for x in ['101', '102', '103'] if x in L])
        dxf = await ev('DNTTegn.toDXF()')
        chk('ROMSKILLE' in dxf, 'DXF har laget ROMSKILLE', dxf.count('ROMSKILLE'))
        pdx = await ev('DNTTegn.planDXF()')
        chk('ROMSKILLE' in pdx, 'plan som DXF har romskillet', pdx.count('ROMSKILLE'))
        nl = len(re.findall(r'LINE\s+8\s+ROMSKILLE\s+6\s+DASHED', pdx))
        chk(nl == 2, 'to romskiller i planen som DXF, stiplet på laget ROMSKILLE', nl)
        fac1 = await ev("DNTTegn._facade({x:0,y:-1}).length")
        chk(fac1 == fac0, 'fasaden er uendret (romskillet er ikke i fasadene)', (fac0, fac1))
        g3 = await ev("(()=>{const g=DNTTegn._geo();return g.mesh.length})()")
        await ev("DNTTegn.run('addRoomSplit',{pts:[{x:6500,y:125},{x:6500,y:4875}]})"); await pg.wait_for_timeout(300)
        g4 = await ev("(()=>{const g=DNTTegn._geo();return g.mesh.length})()")
        chk(g3 == g4, 'ingenting nytt i 3D', (g3, g4))
        await ev('DNTTegn.undo()')
        ifc = await ev('DNTTegn.toIFC()')
        chk(ifc.count('IFCSPACE(') == 3 and ifc0.count('IFCSPACE(') == 1, 'IfcSpace per del', (ifc0.count('IFCSPACE('), ifc.count('IFCSPACE(')))
        chk('ISO-10303-21' in ifc and 'END-ISO-10303-21' in ifc, 'IFC-eksporten virker')

        # --- etasjer: slette etasjen tar romskillene med, eldre filer ---
        await R('addLevel', {'name': '2. etasje', 'z': 2700})
        lv2 = (await Mo())['levels'][-1]['id']
        k5 = await R('addRoomSplit', {'pts': [P(4000, 125), P(4000, 4875)], 'lvl': lv2})
        chk((await ev('id=>DNTTegn.roomSplit(id)', k5))['lvl'] == lv2, 'romskille i 2. etasje', lv2)
        await R('deleteLevel', {'id': lv2})
        chk(not any(s['id'] == k5 for s in (await Mo())['roomSplits']), 'sletting av etasjen tar romskillet med')
        old = await ev("(()=>{const m=DNTTegn.model();delete m.roomSplits;return m})()")
        await ev('m=>DNTTegn.load(m)', old)
        m = await Mo()
        chk(m['roomSplits'] == [] and len(m['rooms']) == 1, 'eldre fil uten romskiller åpnes uendret', (m['roomSplits'], len(m['rooms'])))
        bad = await ev("(()=>{const m=DNTTegn.model();m.roomSplits=[{id:'kx',pts:[{x:1,y:2}]},{id:'ky',pts:[{x:4000,y:125},{x:4000,y:4875}]},null];return m})()")
        await ev('m=>DNTTegn.load(m)', bad)
        m = await Mo()
        chk([s['id'] for s in m['roomSplits']] == ['ky'] and m['roomSplits'][0]['lvl'] == m['levels'][0]['id'], 'ugyldige romskiller tas bort ved åpning, etasje settes', m['roomSplits'])
        chk(len(m['rooms']) == 2, 'romskillet i filen deler rommet', len(m['rooms']))

        # --- kontrollrunden: romskillet følger veggene (dreiing, flytting, endepunkt, lengde, tykkelse, mus), innervegg, utheving, festing ---
        async def house(inner=False):
            await ev("DNTTegn.load({name:'Test',walls:[],types:null})")
            w4 = []
            for a, bb in [((0, 0), (8000, 0)), ((8000, 0), (8000, 5000)), ((8000, 5000), (0, 5000)), ((0, 5000), (0, 0))]:
                w4.append(await R('addWall', {'a': P(*a), 'b': P(*bb), 'type': 'yv', 'height': 2400}))
            if inner: w4.append(await R('addWall', {'a': P(4000, 0), 'b': P(4000, 5000), 'type': 'iv', 'height': 2400}))
            return w4
        async def named(pts):
            k = await R('addRoomSplit', {'pts': pts})
            ids = await ev("DNTTegn.model().rooms.slice().sort((a,b)=>a.y-b.y).map(r=>r.id)")
            await R('updateRoom', {'id': ids[0], 'name': 'Stue'}); await R('updateRoom', {'id': ids[1], 'name': 'Kjokken'})
            return k
        rn = lambda: ev("DNTTegn.summary().levels.flatMap(l=>l.rooms).map(r=>[r.name,r.m2]).sort()")
        spts = lambda k: ev('id=>DNTTegn.model().roomSplits.find(s=>s.id===id).pts', k)
        two = lambda r: len(r) == 2 and [x[0] for x in r] == ['Kjokken', 'Stue']
        for piv, ang, want in [((4000, 2500), 30, [P(535.9, 500), P(7464.1, 4500)]), ((0, 0), 90, [P(-2500, 0), P(-2500, 8000)])]:
            ws = await house(); k = await named([P(0, 2500), P(8000, 2500)])
            await R('rotateSelection', {'ids': ws, 'pivot': P(*piv), 'angle': ang})
            r = await rn(); q = await spts(k)
            chk(all(abs(q[i]['x'] - want[i]['x']) < 0.2 and abs(q[i]['y'] - want[i]['y']) < 0.2 for i in range(2)), f'veggene dreid {ang}° uten romskillet: romskillet dreies med', q)
            chk(two(r) and all(abs(x[1] - 18.4) < 0.02 for x in r), f'dreid {ang}°: begge rommene og navnene står', r)
        ws = await house(); k = await named([P(0, 2500), P(8000, 2500)])
        await R('moveSelection', {'ids': ws, 'dx': 1000, 'dy': 700})
        q = await spts(k); r = await rn()
        chk(q == [P(1000, 3200), P(9000, 3200)] and two(r) and all(abs(x[1] - 18.4) < 0.02 for x in r), 'veggene flyttet uten romskillet: romskillet følger, 18,4 + 18,4', (q, r))
        ws = await house(); k = await named([P(125, 2500), P(7875, 2500)])
        for c, a, t in [('moveEndpoint', {'id': ws[1], 'end': 'b', 'to': P(9000, 5000)}, 'moveEndpoint'), ('updateWall', {'id': ws[0], 'length': 9000}, 'updateWall length'),
                        ('updateWall', {'id': ws[1], 'type': 'iv'}, 'updateWall ny veggtype (tynnere)'), ('rotateWall', {'id': ws[1], 'angle': 5, 'pivot': 'a'}, 'rotateWall')]:
            await R(c, a)
            q = await spts(k); r = await rn(); inf = await ev('id=>DNTTegn.roomSplit(id)', k)
            chk(inf['deler'] and two(r) and q[0] == P(125, 2500) and q[1]['y'] == 2500 and q[1]['x'] != 7875, f'{t}: enden følger østveggen, rommene står', (q, r))
            chk(not await note(), f'{t}: ingen melding om sammenslåing', await note())
            await ev('DNTTegn.undo()')
        chk(await spts(k) == [P(125, 2500), P(7875, 2500)], 'angre setter enden tilbake')
        # tykkere vegg: enden følger innerflaten
        await R('updateWall', {'id': ws[1], 'type': 'lv'})
        chk((await spts(k))[1]['x'] == 7925, 'laftevegg 150: enden på innerflaten 7925', await spts(k))
        await ev('DNTTegn.undo()')
        # med musa: dra hjørnet (8000,5000) til (9000,5000), og dra hele østveggen
        await ev('DNTTegn.fit()'); await ev('id=>DNTTegn.select([id])', ws[1]); await pg.wait_for_timeout(80)
        await ev("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:1,step:100})")
        a = await S(8000, 5000); bb = await S(9000, 5000)
        await pg.mouse.move(a['x'], a['y']); await pg.mouse.down(); await pg.mouse.move((a['x'] + bb['x']) / 2, a['y'], steps=4)
        mid = await spts(k)
        await pg.mouse.move(bb['x'], bb['y'], steps=4); await pg.mouse.up(); await pg.wait_for_timeout(100)
        e1 = (await Mo())['walls'][1]['b']
        q = await spts(k); r = await rn()
        chk(e1 == P(9000, 5000), 'hjørnet er dratt til (9000, 5000)', e1)
        chk(mid[1]['x'] > 7875, 'enden følger allerede mens hjørnet dras', mid)
        chk(abs(q[1]['x'] - 8372.5) < 1 and two(r), 'dra hjørnet: enden følger den skrå veggen, rommene står', (q, r))
        await ev('DNTTegn.undo()')
        chk(await spts(k) == [P(125, 2500), P(7875, 2500)], 'angre etter draget setter enden tilbake')
        await ev("DNTTegn.select([])"); await ev('id=>DNTTegn.select([id])', ws[1]); await pg.wait_for_timeout(50)
        a = await S(8000, 1000); bb = await S(8600, 1000)
        await pg.mouse.move(a['x'], a['y']); await pg.mouse.down(); await pg.mouse.move(bb['x'], bb['y'], steps=6); await pg.mouse.up(); await pg.wait_for_timeout(100)
        q = await spts(k); xw = (await Mo())['walls'][1]['a']['x']
        chk(q[1]['x'] == xw - 125 and two(await rn()), 'dra hele østveggen: enden følger', (q, xw))
        await ev('DNTTegn.undo()')
        await ev("DNTTegn.snap({pkt:1,hjorne:1,midt:1,vegg:1,linje:1,grid:0,step:600})")
        # sletting av romskillet: melding om at rommene er slått sammen
        await R('delete', {'id': k})
        nt = await note()
        chk('slått sammen' in nt and ('Kjokken' in nt or 'Stue' in nt), 'melding når rommene slås sammen', nt)
        await ev('DNTTegn.undo()')
        # romskille som krysser en innervegg: rommene på begge sider er med, panelet viser dem
        ws = await house(True); k = await R('addRoomSplit', {'pts': [P(0, 2500), P(8000, 2500)]})
        inf = await ev('id=>DNTTegn.roomSplit(id)', k)
        chk(inf['deler'] and len(inf['rom']) == 4, 'romskille gjennom innerveggen: fire rom i roomSplit', inf['rom'])
        await pg.keyboard.press('j'); await pg.wait_for_timeout(80)
        ph = await ev("document.querySelector('#props').innerText")
        chk('Deler ikke' not in ph and '104' in ph, 'lista over romskiller viser rommene', ph[-200:])
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(50)
        # Velg: romskillet under musa blir rødt
        await ev('DNTTegn.select([])'); await ev('DNTTegn.fit()')
        s_ = await S(3000, 2500); await pg.mouse.move(s_['x'], s_['y'] + 2, steps=2); await pg.wait_for_timeout(60)
        chk(await ev('DNTTegn._hoverSplit()') == k, 'romskillet under musa er uthevet', await ev('DNTTegn._hoverSplit()'))
        s_ = await S(3000, 1200); await pg.mouse.move(s_['x'], s_['y'], steps=2); await pg.wait_for_timeout(60)
        chk(await ev('DNTTegn._hoverSplit()') is None, 'ikke uthevet når musa er borte', await ev('DNTTegn._hoverSplit()'))
        # festing «På romskille» runder til hele 10 mm i koordinatene, ikke fra startpunktet
        ws = await house(); k = await R('addRoomSplit', {'pts': [P(125, 2500), P(7875, 2500)]})
        await ev('DNTTegn.fit()'); await pg.keyboard.press('j'); await pg.wait_for_timeout(60)
        await clk(6000, 2500); await clk(6000, 125); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(100)
        m = await Mo()
        chk(m['roomSplits'][-1]['pts'] == [P(6000, 2500), P(6000, 125)], 'klikk på x = 6000 på romskillet gir 6000', m['roomSplits'][-1]['pts'])
        await pg.keyboard.press('Space')

        chk(not errs, 'ingen feil på siden', errs[:3])
        await b.close()
    print(f'\n{ok} OK, {fail} FAIL'); return fail

if __name__ == '__main__':
    sys.exit(1 if asyncio.run(main()) else 0)
