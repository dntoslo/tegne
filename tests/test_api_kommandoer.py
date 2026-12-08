"""API-et for Claude og MCP (8. desember 2026, punkt 2 i docs/arbeidsko.md): "$n" i DNTTegn.batch viser til resultatet fra steg n (fra 1),
feil sier hvilket argument som er feil og hva som er gyldig, manglende argumenter avvises, ukjente argumenter gir advarsel i note() og last(),
og yttervegger tegnet med klokka (fast regel: mot klokka) og dører i dem gir advarsel. Fasiteksempelet i mcp/dnt_tegn_mcp/api.md kjøres her."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
def ok(c,m): print(('OK   ' if c else 'FAIL ')+m)

def ring(pts,typ='yv'):
    n=len(pts); return [{'cmd':'addWall','args':{'a':{'x':pts[i][0],'y':pts[i][1]},'b':{'x':pts[(i+1)%n][0],'y':pts[(i+1)%n][1]},'type':typ}} for i in range(n)]
CCW=[(0,0),(8000,0),(8000,5000),(0,5000)]

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(**launch_args())
        pg=await b.new_page(viewport={'width':1400,'height':900})
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await route(pg); await pg.goto(INDEX.replace('?eksempel','')); await pg.wait_for_timeout(1500)
        R=lambda c,a: pg.evaluate('([c,a])=>DNTTegn.run(c,a)',[c,a])
        B=lambda l: pg.evaluate('l=>DNTTegn.batch(l)',l)
        async def err(fn,*a):
            try: await fn(*a); return ''
            except Exception as e: return str(e).split('Error: ',1)[-1].splitlines()[0]
        blank=lambda: pg.evaluate('DNTTegn.load(DNTTegn.blank())')
        hist=lambda: pg.evaluate('DNTTegn.model().walls.length')

        # Fasiten i api.md: hus 8 x 5 m med dør, to vinduer, saltak og ringmur i én batch med $n
        fasit=json.load(open(os.path.join(ROOT,'tests','ref','fasit_hus.json'),encoding='utf-8'))
        await blank()
        res=await B(fasit)
        ok(len(res)==len(fasit) and all(res), f'fasit: alle stegene gir resultat: {res}')
        m=await pg.evaluate('DNTTegn.model()')
        ops=m['openings']
        ok(len(m['walls'])==4 and len(ops)==3 and len(m['roofs'])==1 and len(m['found'])==1, 'fasit: 4 vegger, 3 åpninger, 1 tak, 1 ringmur')
        ok(all(o['wall'] in (res[0],res[2]) for o in ops) and ops[0]['wall']==res[0] and ops[2]['wall']==res[2], '$1 og $3 ble byttet med id-ene til sør- og nordveggen')
        ok(m['roofs'][0]['walls']==res[:4] or set(m['roofs'][0]['walls'])==set(res[:4]), 'taket ligger på de fire veggene ($1 i wall)')
        last=await pg.evaluate('DNTTegn.last()')
        ok(not last['advarsler'], f'fasit: ingen advarsler: {last}')
        await pg.evaluate('DNTTegn.undo()'); m=await pg.evaluate('DNTTegn.model()')
        ok(not m['walls'] and not m['openings'] and not m['roofs'] and not m['found'], 'fasit: ett angresteg tar bort alt')

        # $n-feil
        await blank()
        e=await err(B,[*ring(CCW)[:1],{'cmd':'addOpening','args':{'wall':'$2'}}])
        ok('$2 viser til steg 2' in e and 'Steg 2 (addOpening)' in e and 'Ingenting er endret' in e, f'$2 i steg 2: {e}')
        e=await err(B,[*ring(CCW)[:1],{'cmd':'addOpening','args':{'wall':'$0'}}])
        ok('telles fra 1' in e, f'$0 gir melding om at stegene telles fra 1: {e}')
        e=await err(B,[*ring(CCW)[:1],{'cmd':'moveWall','args':{'id':'$1','dx':10}},{'cmd':'addOpening','args':{'wall':'$2'}}])
        ok('gir ikke noe resultat' in e, f'$n til et steg uten resultat: {e}')
        ok(await hist()==0, 'feil i batch endrer ingenting')
        r=await B([*ring(CCW),{'cmd':'addFound','args':{'walls':['$1','$2','$3','$4'],'kind':'ring'}},{'cmd':'addText','args':{'x':1,'y':1,'s':'$$1'}}])
        m=await pg.evaluate('DNTTegn.model()')
        ok(m['found'][0]['walls']==r[:4] and m['texts'][0]['s']=='$1', '$n i en liste virker, og $$1 gir teksten $1')
        e=await err(R,'addOpening',{'wall':'$1'})
        ok('virker bare i DNTTegn.batch' in e, f'$1 i run gir melding: {e}')
        e=await err(B,{'cmd':'addWall'})
        ok('liste med steg' in e, f'batch uten liste: {e}')
        e=await err(B,[None])
        ok('Steg 1' in e and '{cmd, args}' in e, f'null som steg: {e}')

        # feil som sier hva som er gyldig
        await blank(); ids=await B(ring(CCW))
        cases=[
         ('addWall',{'a':{'x':0,'y':0},'b':{'x':1,'y':0},'type':'yttervegg'},['Ukjent veggtype yttervegg','Gyldige: yv, lv, iv, gm, lg']),
         ('addWall',{'a':[0,0],'b':{'x':1000,'y':0}},['a og b som punkter {x, y}']),
         ('addWall',{'a':{'x':0,'y':0}},['addWall mangler b']),
         ('addOpening',{'wall':ids[0],'kind':'dør'},['Ukjent kind dør','window, door']),
         ('addOpening',{'wall':ids[0],'hand':'V'},['hand må være L eller R']),
         ('addOpening',{'wall':ids[0],'swing':0},['swing må være 1 eller -1']),
         ('addOpening',{},['addOpening mangler wall']),
         ('addOpening',{'wall':ids[0],'kind':'door','door':{'style':'glassdør'}},['Ukjent door.style glassdør','tett, glass, snipp, fylling']),
         ('addRoof',{'kind':'saltak'},['Ukjent taktype saltak','gable']),
         ('addRoof',{'mat':'tegl'},['Ukjent tekking (mat) tegl','papp']),
         ('addRoof',{'pitch':80},['pitch må være mellom 0 og 75']),
         ('addRoof',{'over':500},['over må være et objekt {eave, g1, g2}']),
         ('addRoof',{'ridge':'lang'},['ridge må være long, short']),
         ('addFound',{'kind':'ringmur'},['Ukjent fundament ringmur','ring, stripe, slab, piles']),
         ('addFound',{'pts':[[0,0],[1000,0],[0,1000]]},['Punktene skrives som {x, y}']),
         ('addFound',{'paths':[{'x':0,'y':0},{'x':1000,'y':0},{'x':0,'y':1000}]},['paths er en liste av lister']),
         ('addSlab',{'kind':'tre'},['Ukjent dekke tre','bjelkelag, betong']),
         ('updateWall',{'id':ids[0],'clad':'panel'},['Ukjent kledning panel','liggende']),
         ('updateWall',{'id':ids[0],'type':'x'},['Ukjent veggtype x','Gyldige']),
         ('updateRoof',{'id':'finnes-ikke'},['Fant ikke tak finnes-ikke']),
         ('moveEndpoint',{'id':ids[0],'end':'c','to':{'x':0,'y':0}},['end må være a eller b']),
         ('rotateWall',{'id':ids[0],'angle':90,'pivot':'midt'},['pivot må være a, b, mid']),
         ('addDim',{'kind':'lin','p1':{'x':0,'y':0},'p2':{'x':1,'y':0},'mode':'x'},['mode må være a']),
         ('addAnnot',{'view':'fasade','p':{'x':0,'y':0}},['Ukjent view fasade']),
         ('addAnnot',{'view':'plan','p':{'x':0,'y':0},'h':0},['Tekststørrelse (h) må være over 0']),
         ('setSite',{'ground':'lav'},['ground må være et tall']),
         ('delete',{'id':'finnes-ikke'},['Fant ikke finnes-ikke']),
         ('tull',{},['Ukjent kommando: tull','addWall']),
        ]
        n0=await hist()
        for c,a,words in cases:
            e=await err(R,c,a)
            ok(e and all(w in e for w in words), f'{c} {json.dumps(a,ensure_ascii=False)[:70]}: {e}')
        ok(await hist()==n0, 'feilene endret ingenting')

        # ukjente argumenter gir advarsel, ikke stille
        o=await R('addOpening',{'wall':ids[0],'kind':'door','hnd':'R'})
        last=await pg.evaluate('DNTTegn.last()'); nt=await pg.evaluate('DNTTegn.note()')
        ok(o and last['advarsler'] and 'hnd' in last['advarsler'][0] and 'Gyldige' in last['advarsler'][0] and 'hnd' in nt, f'ukjent argument gir advarsel: {last}')
        await B([{'cmd':'addText','args':{'x':0,'y':0,'tekst':'Hei'}}])
        last=await pg.evaluate('DNTTegn.last()')
        ok(last['advarsler'] and last['advarsler'][0].startswith('Steg 1:') and 'tekst' in last['advarsler'][0], f'ukjent argument i batch: {last}')
        e=await err(R,'addOpening',{'wal':ids[0]})
        ok('mangler wall' in e and 'ukjent: wal' in e, f'manglende og ukjent argument: {e}')

        # ekte booleaner og 1/0 virker likt
        await R('addLevel',{'copyWalls':False,'slab':False})
        lv=await pg.evaluate('DNTTegn.levels()'); m=await pg.evaluate('DNTTegn.model()')
        ok(len(lv)==2 and not [w for w in m['walls'] if w['lvl']==lv[1]['id']] and not m['slabs'], 'addLevel med copyWalls:false og slab:false')
        await pg.evaluate('DNTTegn.undo()')
        await R('addLevel',{'copyWalls':True,'slab':True})
        m=await pg.evaluate('DNTTegn.model()')
        ok(len([w for w in m['walls'] if w['lvl']!='L1'])==4 and len(m['slabs'])==1, 'addLevel med copyWalls:true og slab:true')
        await pg.evaluate('DNTTegn.undo()')
        f=await R('addFound',{'kind':'piles','round':True})
        ok((await pg.evaluate('DNTTegn.model()'))['found'][0]['round']==1, 'round:true gir runde peler')
        await R('updateFound',{'id':f,'round':'false'})
        ok((await pg.evaluate('DNTTegn.model()'))['found'][0]['round']==0, "round:'false' gir 0")
        r=await R('addRoof',{'kind':'shed','hi':'0'})
        ok((await pg.evaluate('DNTTegn.model()'))['roofs'][0]['hi']==0, "addRoof hi:'0' gir 0 (før 1)")
        await R('setSite',{'autoRooms':'false'})
        ok((await pg.evaluate('DNTTegn.model()'))['site']['autoRooms'] is False, "autoRooms:'false' gir false")
        await R('setSite',{'autoRooms':True})

        # yttervegger med klokka og dører i dem
        await blank(); cw=list(reversed(CCW))
        ids=await B(ring(cw))
        last=await pg.evaluate('DNTTegn.last()')
        ok(any('med klokka' in a for a in last['advarsler']), f'vegger med klokka gir advarsel: {last}')
        await R('addOpening',{'wall':ids[0],'kind':'door'})
        last=await pg.evaluate('DNTTegn.last()')
        ok(any('Døra' in a and 'slår ut' in a for a in last['advarsler']), f'dør i vegg med klokka gir advarsel: {last}')
        await R('addOpening',{'wall':ids[1],'kind':'window'})
        ok(not (await pg.evaluate('DNTTegn.last()'))['advarsler'], 'vindu i vegg med klokka gir ingen advarsel (rettes opp av programmet)')
        await blank(); ids=await B(ring(CCW))
        ok(not (await pg.evaluate('DNTTegn.last()'))['advarsler'], 'vegger mot klokka gir ingen advarsel')
        await blank(); r=ring(CCW); r[1]['args']['a'],r[1]['args']['b']=r[1]['args']['b'],r[1]['args']['a']
        await B(r)
        ok(any('ikke samme vei' in a for a in (await pg.evaluate('DNTTegn.last()'))['advarsler']), 'vegger som går hver sin vei gir advarsel')

        # rom i samme batch og roomAt med etasje
        await blank(); await B(ring(CCW))
        q=await pg.evaluate('DNTTegn.roomAt(4000,2500,"L1")')
        ok(bool(q), f'roomAt med etasje: {q}')

        # Kontrollfunn 8. desember 2026 (kveld): ukjent etasje, updateOpening, "$$1" i run, duplikat, box, angre forbi en åpning
        await blank(); ids=await B(ring(CCW))
        e=await err(R,'addWall',{'a':{'x':0,'y':9000},'b':{'x':4000,'y':9000},'lvl':'L9'})
        ok('Fant ikke etasje L9' in e and 'L1 (1. etasje)' in e, f'ukjent lvl gir feil med etasjene: {e}')
        await R('addLevel',{})
        l2=(await pg.evaluate('DNTTegn.levels()'))[1]
        v=await R('addWall',{'a':{'x':0,'y':9000},'b':{'x':4000,'y':9000},'lvl':l2['name']})
        ok((await pg.evaluate(f'DNTTegn.model().walls.find(w=>w.id==="{v}").lvl'))==l2['id'], 'lvl med etasjenavnet legger veggen i den etasjen')
        await blank(); ids=await B(ring(CCW)); o=await R('addOpening',{'wall':ids[0],'kind':'door'})
        for a,t in [({'hand':'X'},'hand må være L eller R'),({'kind':'dør'},'Ukjent kind dør'),({'swing':0},'swing må være 1 eller -1'),
                    ({'kind':'window','win':{'op':'sving'}},'Ukjent win.op sving'),({'win':{'sash':3}},'Ukjent win.sash'),({'door':{'stil':'glass'}},'Ukjent door.stil')]:
            e=await err(R,'updateOpening',{'id':o,**a})
            ok(t in e, f'updateOpening {a} avvises: {e}')
        op=await pg.evaluate(f'DNTTegn.model().openings.find(x=>x.id==="{o}")')
        ok(op['kind']=='door' and op['hand']=='L' and op['swing']==1, f'avvist updateOpening endrer ingenting: {op}')
        e=await err(R,'addOpening',{'wall':ids[1],'win':{'sashes':2,'sash':3}})
        ok('Ukjent win.sash' in e, f'ukjent nøkkel i win i addOpening avvises: {e}')
        t=await R('addText',{'x':0,'y':0,'s':'$$1'})
        ok((await pg.evaluate(f'DNTTegn.model().texts.find(x=>x.id==="{t}").s'))=='$1', '"$$1" i run gir teksten $1, som i batch')
        e=await err(R,'addText',{'x':0,'y':0,'s':'$1'})
        ok('Skriv "$$1"' in e, f'"$1" i run sier hvordan teksten skrives: {e}')
        await R('addFound',{}); ok(not (await pg.evaluate('DNTTegn.last()'))['advarsler'], 'første fundament gir ingen advarsel')
        await R('addFound',{}); a=(await pg.evaluate('DNTTegn.last()'))['advarsler']
        ok(any('alt har samme type fundament' in x for x in a), f'fundament nummer to under samme bygg gir advarsel: {a}')
        await R('addFound',{'kind':'stripe'}); a=(await pg.evaluate('DNTTegn.last()'))['advarsler']
        ok(not a, f'stripemur ved siden av ringmur gir ingen advarsel: {a}')
        await R('addSlab',{}); await R('addSlab',{}); a=(await pg.evaluate('DNTTegn.last()'))['advarsler']
        ok(any('alt har et dekke' in x for x in a), f'dekke nummer to gir advarsel: {a}')
        await R('addRoof',{}); ok(not (await pg.evaluate('DNTTegn.last()'))['advarsler'], 'første tak gir ingen advarsel')
        await R('addRoof',{}); a=(await pg.evaluate('DNTTegn.last()'))['advarsler']
        ok(any('alt har tak' in x for x in a), f'tak nummer to gir advarsel: {a}')
        sm=await pg.evaluate('DNTTegn.summary()')
        ok(sm['box']=={'x0':-125,'y0':-125,'x1':8125,'y1':5125} and sm['senter']=={'x0':0,'y0':0,'x1':8000,'y1':5000}, f'box er ytterflaten, senter er senterlinjene: {sm["box"]} {sm["senter"]}')
        # angre forbi en åpning: DNTTegn.switched() sier at tegningen ble byttet
        await blank(); await B(ring(CCW)); await R('setName',{'name':'Første'})
        await blank(); await R('addWall',{'a':{'x':0,'y':0},'b':{'x':1000,'y':0}})
        await pg.evaluate('DNTTegn.undo()'); s1=await pg.evaluate('DNTTegn.switched()')
        await pg.evaluate('DNTTegn.undo()'); s2=await pg.evaluate('DNTTegn.switched()')
        ok(not s1 and s2 and (await pg.evaluate('DNTTegn.model().name'))=='Første', f'switched() er true bare etter angre av en åpning: {s1} {s2}')
        await pg.evaluate('DNTTegn.redo()'); s3=await pg.evaluate('DNTTegn.switched()')
        await pg.evaluate('DNTTegn.redo()'); s4=await pg.evaluate('DNTTegn.switched()')
        ok(s3 and not s4, f'switched() er true etter gjør om av en åpning: {s3} {s4}')
        await pg.evaluate('DNTTegn.undo()'); await pg.evaluate('DNTTegn.undo()')
        ok(await pg.evaluate('DNTTegn.switched()'), 'angre av åpningen igjen etter gjør om gir switched()')

        await pg.evaluate("DNTTegn.load(DNTTegn.blank())")
        ok(not errs, f'ingen sidefeil: {errs}')
        await b.close()

asyncio.run(main())
