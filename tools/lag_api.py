"""Lager argumentdelen av API-dokumentasjonen fra src/argumenter.json (argumentene til kommandoene, skrevet ett sted).

  python tools/lag_api.py           skriver filene under (build.py kjører den også)
  python tools/lag_api.py --sjekk   skriver ingenting, exit-kode 1 når en fil ikke er i takt (tests/test_api_dok.py)

Lager:
- mcp/dnt_tegn_mcp/args.json: argumentene med arv (som) og felles argumenter løst opp. MCP-serveren henter
  kommandoene, beskrivelsene, gyldige verdier og standardverdier herfra.
- mcp/dnt_tegn_mcp/api.md: delen mellom markørene START og SLUTT. Resten av filen er skrevet for hånd.
- CMD_ARGS til index.html (argumenter() gir den, build.py setter den inn): {kommando: 'a!,b!,type,…'}, ! = påkrevd.
Bare standardbiblioteket. Leser og skriver UTF-8.
"""
import json, os, sys

ROT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KILDE = os.path.join(ROT, 'src', 'argumenter.json')
ARGS_JSON = os.path.join(ROT, 'mcp', 'dnt_tegn_mcp', 'args.json')
API_MD = os.path.join(ROT, 'mcp', 'dnt_tegn_mcp', 'api.md')
START = '<!-- START: laget av tools/lag_api.py fra src/argumenter.json. Ikke rediger her, endre src/argumenter.json og kjør python build.py -->'
SLUTT = '<!-- SLUTT: laget av tools/lag_api.py -->'
ARV = ('t', 'v', 'eller', 'k', 'd')  # det et argument arver fra samme argument i kommandoen i «som»
FELT = ('req', 't', 'v', 'eller', 'std', 'stdt', 'd', 'k')


def les():
    with open(KILDE, encoding='utf-8') as f:
        return json.load(f)


def kommandoer(kilde):
    return {c: s for c, s in kilde.items() if not c.startswith('_')}


def los(kilde):
    """Argumentene med arv løst opp: {kommando: {g, d, ret, a: {navn: {req, t, v, eller, std, stdt, d, k, som}}}}."""
    felles, K, ut = kilde.get('_felles', {}), kommandoer(kilde), {}

    def los1(c):
        if c in ut:
            return ut[c]
        s, a = K[c], {}
        sa = los1(s['som'])['a'] if s.get('som') else {}
        for n, x in s.get('a', {}).items():
            base, fra = {}, None
            if n in sa:
                base = {k: sa[n][k] for k in ARV if k in sa[n]}
                fra = s['som']
            elif n in felles:
                base = dict(felles[n])
            m = {**base, **x}
            # «som i addWall» i api.md når argumentet ikke har egen beskrivelse
            if fra and 'd' not in x:
                m['som'] = fra
            a[n] = {k: m[k] for k in FELT + ('som',) if k in m}
        ut[c] = {k: s[k] for k in ('g', 'd', 'ret') if k in s}
        ut[c]['a'] = a
        return ut[c]

    for c in K:
        los1(c)
    return {c: ut[c] for c in K}


def argumenter(kilde):
    """CMD_ARGS til programmet: {kommando: 'a!,b!,type'}."""
    return {c: ','.join(n + ('!' if x.get('req') else '') for n, x in s.get('a', {}).items()) for c, s in kommandoer(kilde).items()}


def kode(v):
    return '`' + (json.dumps(v, ensure_ascii=False) if not isinstance(v, str) else ("''" if v == '' else v)) + '`'


def typetekst(x):
    if 'v' in x:
        return ', '.join(kode(v) for v in x['v'])
    t = x.get('t', '')
    if 'eller' in x:
        t += ' eller ' + ', '.join(kode(v) for v in x['eller'])
    return t


def standard(x):
    if 'std' in x:
        return kode(x['std'])
    return x.get('stdt', '')


def celle(s):
    return str(s).replace('|', '\\|').replace('\n', ' ')


def rader(navn, x, ut, foran=''):
    n = foran + navn
    vis = f'**{n}**' if x.get('req') else n
    besk = f"som i `{x['som']}`" if x.get('som') else x.get('d', '')
    ut.append(f'| {vis} | {celle(typetekst(x))} | {celle(standard(x))} | {celle(besk)} |')
    if 'k' in x and not x.get('som'):
        for kn, kx in x['k'].items():
            rader(kn, kx, ut, n + '.')


def signatur(c, s):
    deler = [f'`**`{n}`**`' if x.get('req') else n for n, x in s['a'].items()]
    sig = ', '.join(deler)
    sig = f'`{c} {{{sig}}}`'.replace('``', '')
    ret = s.get('ret')
    pil = '→ tall' if ret == 'tall' else (f'→ [id `{ret[5:]}…`, …]' if ret and ret.startswith('ider:') else (f'→ id `{ret}…`' if ret else '→ null'))
    return f'- {sig} {pil}. {s.get("d", "")}'.rstrip()


def api_del(L):
    ut, gruppe = [START, ''], None
    grupper = []
    for s in L.values():
        if s.get('g') not in grupper:
            grupper.append(s.get('g'))
    for g in grupper:
        ut += [f'### {g}', '']
        for c, s in L.items():
            if s.get('g') != g:
                continue
            ut.append(signatur(c, s))
            # arvede argumenter uten noe eget (påkrevd, standard) står samlet på én linje, ikke som rader
            arv = [n for n, x in s['a'].items() if x.get('som') and not x.get('req') and 'std' not in x and 'stdt' not in x]
            egne = [n for n in s['a'] if n not in arv]
            if egne:
                ut += ['', '| argument | type | standard | beskrivelse |', '|---|---|---|---|']
                for n in egne:
                    rader(n, s['a'][n], ut)
            if arv:
                fra = s['a'][arv[0]]['som']
                ut += ['', f'Ellers som i `{fra}`: ' + ', '.join(arv) + '.']
            ut.append('')
    ut.append(SLUTT)
    return '\n'.join(ut)


def filer():
    """{sti: innhold} for filene generatoren lager."""
    kilde = les()
    L = los(kilde)
    args = {'_om': 'Laget av tools/lag_api.py fra src/argumenter.json. Ikke rediger, endre src/argumenter.json og kjør python build.py.', **L}
    with open(API_MD, encoding='utf-8') as f:
        md = f.read()
    i, j = md.find(START), md.find(SLUTT)
    if i < 0 or j < i:
        raise SystemExit(f'Fant ikke markørene START og SLUTT i {API_MD}')
    md = md[:i] + api_del(L) + md[j + len(SLUTT):]
    return {ARGS_JSON: json.dumps(args, ensure_ascii=False, indent=1) + '\n', API_MD: md}


def main():
    sjekk = '--sjekk' in sys.argv[1:]
    feil = []
    for p, innhold in filer().items():
        gammel = open(p, encoding='utf-8').read() if os.path.exists(p) else None
        if gammel == innhold:
            continue
        if sjekk:
            feil.append(os.path.relpath(p, ROT))
        else:
            with open(p, 'w', encoding='utf-8', newline='\n') as f:
                f.write(innhold)
            print('skrev', os.path.relpath(p, ROT))
    if feil:
        print('Ikke i takt med src/argumenter.json (kjør python build.py):', ', '.join(feil))
        sys.exit(1)


if __name__ == '__main__':
    main()
