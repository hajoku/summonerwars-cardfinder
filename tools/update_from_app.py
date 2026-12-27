#!/usr/bin/env python3
"""Update the card data from the official Summoner Wars web app.

The web app (https://summonerwars.plaidhatgames.com) ships all card data in its JavaScript
bundle. This script reads that bundle and regenerates

    data/cards.json, data/units.csv, data/units_full.csv, data/events.csv, data/abilities.csv

The app is the source of truth for names, stats, deck symbols, texts, starting units and
starter decks. A few things are not in the app and are kept from the existing data:

    * ability groups        (data/abilities.csv, column "Groups")
    * event groups          (data/events.csv, column "Groups")
    * copies per card       (data/*.csv, column "Copies"; new cards get the usual 1/4/2)
    * play phase of structure events (the app has none; we use "Build Phase")

New abilities and events have no groups yet. The script lists them at the end; add the
groups in abilities.csv / events.csv and run the script again (it is idempotent).

Usage:
    python3 tools/update_from_app.py                 # downloads the current bundle
    python3 tools/update_from_app.py main.xxxx.js    # uses a bundle you saved yourself

Only the Python standard library is needed.
"""
import csv, io, json, re, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'
APP = 'https://summonerwars.plaidhatgames.com/'

# The app's deck symbol names -> the names used on this site (and on the printed cards)
SYM = {'Psychic': 'Resolve', 'Primal': 'Instinct', 'Trickster': 'Cunning', 'Nature': 'Earth',
       'Engineering': 'Logic', 'Martial': 'Mercenary'}
# The app writes dice symbols as [s] [m] [r]; this site uses [special] [melee] [ranged]
DICE = {'[s]': '[special]', '[m]': '[melee]', '[r]': '[ranged]'}


# ---------------------------------------------------------------- reading the bundle
def load_bundle(arg):
    if arg:
        return Path(arg).read_text(encoding='utf-8')
    html = urllib.request.urlopen(APP, timeout=60).read().decode('utf-8')
    path = re.search(r'static/js/main\.[0-9a-f]+\.chunk\.js', html).group(0)
    print('bundle:', path)
    return urllib.request.urlopen(APP + path, timeout=120).read().decode('utf-8')


def js_string(body, quote='"'):
    body = re.sub(r'\\x([0-9a-fA-F]{2})', lambda m: '\\u00' + m.group(1), body)
    if quote == "'":
        body = re.sub(r'(?<!\\)"', r'\\"', body)
    return json.loads('"' + body.replace("\\'", "'") + '"')


def scan(s, i):
    """End index of the JS string, array or object literal that starts at s[i]."""
    c = s[i]
    if c in '"\'':
        j = i + 1
        while s[j] != c:
            j += 2 if s[j] == '\\' else 1
        return j + 1
    close = {'[': ']', '{': '}'}[c]
    depth, j, q = 0, i, None
    while True:
        ch = s[j]
        if q:
            if ch == '\\':
                j += 1
            elif ch == q:
                q = None
        elif ch in '"\'':
            q = ch
        elif ch == c:
            depth += 1
        elif ch == close:
            depth -= 1
            if depth == 0:
                return j + 1
        j += 1


class Bundle:
    def __init__(self, src):
        self.s = src
        self.J = self.enum('START_THE_SHOW')      # ability names
        self.Z = self.enum('MIND_CONTROL')        # event names
        self.V = self.enum('BREAKERS')            # factions
        self.W = self.enum('PSYCHIC')             # deck symbols
        self.PH = self.enum_var(re.search(r'phase:([A-Za-z_$]{1,3})\.SUMMON', src).group(1))
        self.active = re.search(r'([A-Za-z_$]{1,3})="active"', src).group(1)
        self.jvar = self.enum_name('START_THE_SHOW')
        zvar = self.enum_name('MIND_CONTROL')
        self.zvars = {zvar} | set(re.findall(r'([A-Za-z_$]{1,3})=' + re.escape(zvar) + r'\b', src))
        self.texts()

    def enum_name(self, key):
        return re.search(r'([A-Za-z_$]{1,3})=\{[^{}]*\b' + key + r':"', self.s).group(1)

    def enum_var(self, var):
        m = re.search(r'\b' + re.escape(var) + r'=\{', self.s)
        o = self.s[m.end() - 1:scan(self.s, m.end() - 1)]
        return {k: js_string(v) for k, v in re.findall(r'([A-Z0-9_]+):"((?:[^"\\]|\\.)*)"', o)}

    def enum(self, key):
        return self.enum_var(self.enum_name(key))

    def objects(self, pattern):
        for m in re.finditer(pattern, self.s):
            yield m, self.s[m.start():scan(self.s, m.start())]

    def texts(self):
        """name -> text for abilities (self.abtx) and events (self.evtx); a text is a string or a list of parts."""
        self.abtx, self.evtx = {}, {}
        for m, o in self.objects(r'\{name:([A-Za-z_$]{1,3})\.([A-Z0-9_]+),'):
            var, key = m.group(1), m.group(2)
            t = re.search(r'\btext:', o)
            if not t:
                continue
            raw = o[t.end():scan(o, t.end())]
            if raw[0] in '"\'':
                txt = js_string(raw[1:-1], raw[0])
            else:  # array: strings, the "active" marker and references to abilities
                txt, i = [], 1
                while i < len(raw) - 1:
                    ch = raw[i]
                    if ch in '"\'':
                        e = scan(raw, i); txt.append(('s', js_string(raw[i + 1:e - 1], ch))); i = e
                    elif re.match(r'[A-Za-z_$]', ch):
                        r = re.match(r'([A-Za-z_$][\w$]*)(?:\.([A-Z0-9_]+))?', raw[i:])
                        if r.group(2):
                            txt.append(('r', r.group(2)))
                        elif r.group(1) == self.active:
                            txt.append(('s', 'ACTIVE.'))
                        i += r.end()
                    else:
                        i += 1
            if var == self.jvar:
                self.abtx.setdefault(key, txt)
            elif var in self.zvars:
                self.evtx.setdefault(key, txt)

    def render(self, txt):
        def tidy(t):
            for a, b in DICE.items():
                t = t.replace(a, b)
            return re.sub(r'  +', ' ', t).strip()
        if isinstance(txt, str):
            out = tidy(txt)
        else:
            out, last = '', None
            for kind, x in txt:
                part = tidy(x) if kind == 's' else f'{self.J[x]}. {self.ability_text(x)}'
                out = part if not out else out + (' // ' if kind == 'r' and last == 'r' else ' ') + part
                last = kind
        return out if out.endswith(('.', '!', '"', ')')) else out + '.'

    def ability_text(self, key):
        return self.render(self.abtx[key])

    def cards(self):
        def field(o, k):
            m = re.search(r'\b' + k + r':(\[[^\]]*\]|"(?:[^"\\]|\\.)*"|[^,}\]]+)', o)
            return m.group(1) if m else None
        def num(o, k):
            v = field(o, k)
            return None if v in (None, 'null') else int(v)
        def refs(v):
            return [x.split('.')[-1] for x in re.findall(r'[A-Za-z_$]+\.[A-Z0-9_]+', v or '')]
        units, events = {}, {}
        for m, o in self.objects(r'\{id:"([a-z]{2}[ue]\d+[a-z]?)",'):
            if 'card_type:' not in o:
                continue
            cid = m.group(1)
            base = dict(id=cid, f=self.V[field(o, 'faction').split('.')[-1]],
                        sy=[SYM.get(self.W[k], self.W[k]) for k in refs(field(o, 'deck_symbols'))],
                        hide='dbhide:!0' in o, st='is_structure:!0' in o, lim='limited:!0' in o,
                        cost=num(o, 'cost'), hp=num(o, 'life'))
            if 'card_type:L.UNIT' in o:
                units.setdefault(cid, dict(base, n=js_string(field(o, 'name')[1:-1]),
                                           cls=field(o, 'unit_type').split('.')[-1].title(),
                                           str=num(o, 'strength'), mr='Ranged' if field(o, 'ranged') == '!0' else 'Melee',
                                           ab=refs(field(o, 'abilities'))))
            else:
                key = field(o, 'name').split('.')[-1]
                ph = (field(o, 'phase') or '').split('.')[-1]
                events.setdefault(cid, dict(base, key=key, n=self.Z.get(key, key),
                                            epic=field(o, 'event_type').endswith('EPIC'), ph=self.PH.get(ph)))
        return units, events

    def starting_units(self):
        """faction -> ids of the starting units (summoner first)."""
        out = {}
        for m in re.finditer(r'\{faction:[A-Za-z_$]{1,3}\.([A-Z_]+),setup:\[', self.s):
            arr = self.s[m.end() - 1:scan(self.s, m.end() - 1)]
            out.setdefault(self.V[m.group(1)], [i for i in re.findall(r'id:"([a-z0-9]+)"', arr) if not re.fullmatch(r'g\d+', i)])
        return out

    def starter_decks(self):
        return {self.V[f]: (code, deck) for f, code, deck in
                re.findall(r'\{faction:[A-Za-z_$]{1,3}\.([A-Z_]+),code:"([a-z]+)",deck:"([^"]+)"', self.s)}


# ---------------------------------------------------------------- existing data
def read_csv(name):
    return list(csv.DictReader(io.StringIO((DATA / name).read_text(encoding='utf-8-sig'))))


def write_csv(name, header, rows):
    raw = open(DATA / name, encoding='utf-8-sig', newline='').read() if (DATA / name).exists() else ''
    out = io.StringIO()
    csv.writer(out, lineterminator='\r\n' if '\r\n' in raw else '\n').writerows([header] + rows)
    (DATA / name).write_text(out.getvalue(), encoding='utf-8-sig', newline='')


def split(v):
    return [x for x in (v or '').split(', ') if x]


# ---------------------------------------------------------------- keywords
LIST = re.compile(r"\b((?:[A-Z][a-z]+)(?:(?:, | or |, and an? |, and |, an? | and an? | or an? )[A-Z][a-z]+)*)\s+"
                  r"(?:units?|cards?|events?|commons?|champions?|structures?|Beast)\b")
FRIENDLY = re.compile(r"\bfriendly ([A-Z][a-z]+)\b")


def keywords(cards):
    """Words in at least two card names (and not itself the name of a card) that other cards refer to ("a friendly Ember unit", "a Cultist or Mutant unit").
    Sets c['kn'] (keywords in the card's name) and c['km'] (keywords its text mentions); returns the keywords."""
    said = {}
    for c in cards:
        words = {w for m in LIST.finditer(c['tx']) for w in re.findall(r'[A-Z][a-z]+', m.group(1))}
        words |= set(FRIENDLY.findall(c['tx']))
        said[c['id']] = words
    named = lambda w: {c['id'] for c in cards if re.search(r'\b' + w + r'\b', c['n'])}
    kws = sorted(w for w in {w for s in said.values() for w in s}
                 if len(named(w)) > 1 and w not in {c['n'] for c in cards} and {i for i, s in said.items() if w in s} - named(w))
    for c in cards:
        c.pop('kn', None); c.pop('km', None)
        kn = [w for w in kws if re.search(r'\b' + w + r'\b', c['n'])]
        km = [w for w in kws if w in said[c['id']]]
        if kn: c['kn'] = kn
        if km: c['km'] = km
    return kws


# ---------------------------------------------------------------- main
def main():
    B = Bundle(load_bundle(sys.argv[1] if len(sys.argv) > 1 else None))
    units, events = B.cards()
    old = json.loads((DATA / 'cards.json').read_text(encoding='utf-8'))
    old_by_id = {c['id']: c for c in old['cards']}
    ab_groups = {r['Ability']: split(r['Groups']) for r in read_csv('abilities.csv')}
    ev_rows = {r['Code']: r for r in read_csv('events.csv')}
    copies = {r['Code']: r['Copies'] for f in ('units.csv', 'events.csv') for r in read_csv(f)}
    gorder = old['gorder']

    # hidden or replaced variants of a card: the app's dbhide flag, or a second card of the same faction and name
    alias = dict(old.get('codeAlias', {}))
    keep = {}
    for c in sorted(list(units.values()) + list(events.values()),
                    key=lambda c: (c['hide'], c['id'] not in old_by_id, len(c['id']), c['id'])):
        k = (c['f'], c['n'], c['id'][2])
        if c['id'] in alias or c['hide'] or k in keep:
            alias.setdefault(c['id'], c['n'])
        else:
            keep[k] = c['id']
    alias = {k: v for k, v in alias.items() if k not in keep.values()}

    epics = {}
    for e in events.values():
        if e['epic'] and e['id'] not in alias:
            epics[e['f']] = epics.get(e['f'], 0) + 1

    cards, need_groups = [], set()
    for c in list(units.values()) + list(events.values()):
        if c['id'] in alias:
            continue
        o = old_by_id.get(c['id'], {})
        if 'ab' in c:  # unit
            names = [B.J[k] for k in c['ab']]
            tx = ' // '.join(f'{n}. {B.ability_text(k)}' for n, k in zip(names, c['ab']))
            sy = c['sy']
            if c['cls'] == 'Summoner':
                sy = ['Mercenary'] + [s for s in sy if s != 'Mercenary']
            g = []
            for n in names:
                if not ab_groups.get(n):
                    need_groups.add(('ability', n))
                for x in sorted(ab_groups.get(n, []), key=gorder['Unit'].index):
                    if x not in g:
                        g.append(x)
            cp = copies.get(c['id'], '4' if c['cls'] == 'Common' else '1')
            cards.append(dict(t='Unit', f=c['f'], n=c['n'], c=c['cls'], st=c['st'], lim=c['lim'], cp=cp,
                              cost=c['cost'], hp=c['hp'], str=c['str'], mr=c['mr'], sy=sy, tx=tx,
                              cls=c['cls'] + ' Unit', g=g, id=c['id'], _ab=names))
        else:  # event
            g = split(ev_rows[c['id']]['Groups']) if c['id'] in ev_rows else []
            if not g:
                need_groups.add(('event', c['n']))
            ph = c['ph'] or (o.get('ph') or ('Build Phase' if c['st'] else ''))
            cp = copies.get(c['id'], str(2 // epics[c['f']]) if c['epic'] else '2')
            cards.append(dict(t='Event', f=c['f'], n=c['n'], c='Epic' if c['epic'] else 'Standard', st=c['st'], lim=c['lim'],
                              cp=cp, cost=c['cost'], hp=c['hp'], str=None, mr='', ph=ph, sy=c['sy'],
                              tx=B.render(B.evtx[c['key']]) if c['key'] in B.evtx else o.get('tx', ''),
                              cls='Epic Event' if c['epic'] else 'Standard Event', g=g, id=c['id']))

    # keep the existing order, new cards after their kind
    pos = {c['id']: i for i, c in enumerate(old['cards'])}
    cards.sort(key=lambda c: (c['t'] != 'Unit', pos.get(c['id'], 10**6), c['id']))

    # groups (group -> names) as used by the filters
    groups = {'Unit': {g: set() for g in gorder['Unit']}, 'Event': {g: set() for g in gorder['Event']}}
    for c in cards:
        if c['t'] == 'Unit':
            for n in c['_ab']:
                for x in ab_groups.get(n, []):
                    groups['Unit'][x].add(n)
        else:
            for x in c['g']:
                groups['Event'][x].add(c['n'])

    renamed = dict(old.get('renamed', {}))
    for c in cards:
        o = old_by_id.get(c['id'])
        if o and o['n'] != c['n']:
            renamed[o['n']] = c['n']

    renamed_name = lambda n: renamed.get(n, n)

    # starting units, starter decks, faction codes
    by_id = {c['id']: c for c in cards}
    start = {}
    for f, ids in B.starting_units().items():
        names = [by_id[i]['n'] for i in ids if i in by_id and by_id[i]['c'] != 'Summoner']
        prev = [renamed_name(n) for n in old['start'].get(f, [])]
        start[f] = prev if sorted(prev) == sorted(names) else names   # keep the old order if nothing changed
    starter = B.starter_decks()

    kws = keywords(cards)
    facs = sorted({c['f'] for c in cards})
    data = dict(old)
    data.update(cards=[{k: v for k, v in c.items() if not k.startswith('_')} for c in cards], facs=facs,
                groups={k: {g: sorted(v) for g, v in d.items()} for k, d in groups.items()},
                start=dict(sorted(start.items())), factionCodes={f: sorted({c['id'][:2] for c in cards if c['f'] == f})[0] for f in facs},
                keywords=kws, codeAlias=alias, starter={f: deck for f, (_, deck) in sorted(starter.items())}, renamed=renamed)
    (DATA / 'cards.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    # CSVs
    b = lambda v: 'True' if v else 'False'
    s = lambda v: '' if v is None else str(v)
    U = [c for c in cards if c['t'] == 'Unit']
    E = [c for c in cards if c['t'] == 'Event']
    uh = ['Code', 'Faction', 'Name', 'Class', 'Structure', 'Limited', 'Copies', 'Cost', 'Life', 'Strength',
          'Melee/Ranged', 'Deck Symbol', 'Groups', 'Abilities']
    row = lambda c: [c['id'], c['f'], c['n'], c['cls'], b(c['st']), b(c['lim']), c['cp'], s(c['cost']), s(c['hp']),
                     s(c['str']), c['mr'], ', '.join(c['sy']), ', '.join(c['g'])]
    write_csv('units.csv', uh, [row(c) + ['; '.join(c['_ab'])] for c in U])
    write_csv('units_full.csv', uh, [row(c) + [c['tx']] for c in U])
    write_csv('events.csv', ['Code', 'Faction', 'Name', 'Class', 'Structure', 'Copies', 'Cost', 'Life (Structure)',
                             'Play Phase', 'Deck Symbol', 'Groups', 'Effect'],
              [[c['id'], c['f'], c['n'], c['cls'], b(c['st']), c['cp'], s(c['cost']), s(c['hp']), c['ph'],
                ', '.join(c['sy']), ', '.join(c['g']), c['tx']] for c in E])
    abtext = {}
    for c in U:
        for p in c['tx'].split(' // '):
            n, _, t = p.partition('. ')
            abtext.setdefault(n, t)
    write_csv('abilities.csv', ['Ability', 'Text', 'Groups'],
              [[n, abtext[n], ', '.join(sorted(ab_groups.get(n, []), key=gorder['Unit'].index))]
               for n in sorted(abtext, key=str.lower)])

    # report
    new_ids = [c for c in cards if c['id'] not in old_by_id]
    print(f'{len(U)} units, {len(E)} events, {len(facs)} factions, {len(abtext)} abilities')
    new_facs = sorted(set(facs) - set(old['facs']))
    if new_facs:
        print('new factions:', ', '.join(new_facs))
    if new_ids:
        print('new cards:', ', '.join(f"{c['n']} ({c['id']})" for c in new_ids))
    for a, b2 in renamed.items():
        if a not in old.get('renamed', {}):
            print(f'renamed: {a} -> {b2}')
    changed = [c for c in cards if c['id'] in old_by_id and
               {k: v for k, v in c.items() if not k.startswith('_')} != old_by_id[c['id']]]
    if changed:
        print('changed cards:', ', '.join(c['n'] for c in changed))
    if need_groups:
        print('\nWITHOUT GROUPS (add them in data/abilities.csv / data/events.csv, then run again):')
        for kind, n in sorted(need_groups):
            print(f'  {kind}: {n}')
    multi = {f: n for f, n in epics.items() if n > 1}
    if multi:
        print('factions with more than one epic event:', multi)


if __name__ == '__main__':
    main()
