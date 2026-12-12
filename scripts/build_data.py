#!/usr/bin/env python3
"""Build data.js for the PropWorth prototype (Town Square, Dubai).

Usage:
  python3 -I scripts/build_data.py <dld_2026.csv> <data_dubai_transactions_part.csv> <ejari_rent_contracts_part.csv> <out data.js>

Sources (all public):
  1. DLD open data, Transactions export for 2026 (dubailand.gov.ae). Uppercase columns.
  2. data.dubai "Real Estate Transactions", part 1 of 2 (an even half of every month). Lowercase columns.
  3. data.dubai "Rent Contracts" (Ejari), part 1 of 11.
"""
import csv, sys, json, re, statistics as S, collections as C, datetime as D

csv.field_size_limit(10**9)
SQFT = 10.7639
AS_OF = D.date(2026, 12, 12)
TS_AREAS = {'TOWN SQUARE', 'Al Yelayiss 2'}
BEDS = {'Studio': 'S', '1 B/R': '1', '2 B/R': '2', '3 B/R': '3', '4 B/R': '4', '5 B/R': '5'}
EJ_BEDS = {'Studio': 'S', '1bed room+Hall': '1', '2 bed rooms+hall': '2', '3 bed rooms+hall': '3',
           '4 bed rooms+hall': '4', '5 bed rooms+hall': '5'}
# Calibration of the three valuation methods against real DLD sale prices in Town Square
# (set on Jan-Jun 2026 sales, tested on Jul-Dec 2026). Weights follow how close each method came.
CALIBRATION = dict(
    weights=dict(sales=0.34, rent=0.40, new=0.26),
    rentMultiple={'flat|S': 12.8, 'flat|1': 14.5, 'flat|2': 14.6, 'flat|3': 16.7, 'th|3': 19.7, 'th|4': 19.7},
    rentMultipleDefault=dict(flat=14.6, th=19.7),
    resaleToNew={'flat|S': 0.86, 'flat|1': 0.78, 'flat|2': 0.78, 'flat|3': 0.78},
    accuracyWithin10=76, typicalMiss=5,
)
# Illustrative figures that are NOT from public records (shown as estimates in the app)
ILLUSTRATIVE = dict(defaultRate=4.0, bestRate=3.99, followOnRate=5.5, termYears=25)
NAMES = {
    ('TOWN SQUARE ZAHRA', 'flat'): 'Zahra Apartments', ('TOWN SQUARE ZAHRA', 'th'): 'Zahra Townhouses',
    ('TOWN SQUARE SAFI', 'flat'): 'Safi Apartments', ('SAFI TOWNHOUSES', 'th'): 'Safi Townhouses',
    ('TOWN SQUARE HAYAT', 'th'): 'Hayat Townhouses', ('HAYAT BOULEVARD', 'flat'): 'Hayat Boulevard',
    ('TOWN SQUARE JENNA AND WARDA', 'flat'): 'Jenna and Warda Apartments',
    ('RAWDA APARTMENTS', 'flat'): 'Rawda Apartments', ('UNA', 'flat'): 'UNA Apartments', ('LIVA', 'flat'): 'Liva',
}


def f(x):
    try:
        return float(x)
    except Exception:
        return None


def kind_of(sub):
    return 'flat' if sub == 'Flat' else 'th'


def pretty(project, kind):
    if (project, kind) in NAMES:
        return NAMES[(project, kind)]
    return ' '.join(w.capitalize() if w.isupper() or w.islower() else w for w in project.split())


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def quart(xs):
    xs = sorted(xs)
    if len(xs) >= 4:
        q = S.quantiles(xs, n=4)
        return q[0], S.median(xs), q[2]
    m = S.median(xs)
    return min(xs), m, max(xs)


def main(dld_path, half_path, ejari_path, out_path):
    # ---------- 1. DLD full-year 2026 ----------
    sales, loans, offplan = [], [], []
    for r in csv.DictReader(open(dld_path, newline='', encoding='utf-8-sig')):
        if r['AREA_EN'] not in TS_AREAS or r['PROP_SB_TYPE_EN'] not in ('Flat', 'Villa'):
            continue
        area, val = f(r['ACTUAL_AREA']), f(r['TRANS_VALUE'])
        if not area or not val:
            continue
        rec = dict(date=r['INSTANCE_DATE'][:10], area=r['AREA_EN'], sqm=r['ACTUAL_AREA'], sqft=round(area * SQFT),
                   price=round(val), beds=BEDS.get(r['ROOMS_EN']), kind=kind_of(r['PROP_SB_TYPE_EN']),
                   sub=r['PROP_SB_TYPE_EN'], project=r['PROJECT_EN'].strip())
        if r['GROUP_EN'] == 'Sales' and r['IS_OFFPLAN_EN'] == 'Ready' and r['PROCEDURE_EN'] == 'Sale':
            sales.append(rec)
        elif r['GROUP_EN'] == 'Mortgage' and r['PROCEDURE_EN'] == 'Mortgage Registration':
            loans.append(rec)
        elif r['GROUP_EN'] == 'Sales' and r['IS_OFFPLAN_EN'] == 'Off-Plan':
            offplan.append(rec)

    # pair each sale with a loan registered the same day, same area name, same size, same type
    pool = C.defaultdict(list)
    for m in loans:
        pool[(m['area'], m['sqm'], m['sub'], m['date'])].append(m)
    for s in sales:
        k = (s['area'], s['sqm'], s['sub'], s['date'])
        s['loan'] = pool[k].pop(0)['price'] if pool[k] else 0
    sales = [s for s in sales if s['beds'] and s['project']]
    # drop records that are clearly not a normal sale of a whole home (part shares, data errors):
    # price per sq ft under 55% or over 180% of the community median for that home type
    med_psf = {}
    for s in sales:
        med_psf.setdefault((s['kind'], s['beds']), []).append(s['price'] / s['sqft'])
    med_psf = {k: S.median(v) for k, v in med_psf.items()}
    before = len(sales)
    sales = [s for s in sales if 0.55 <= (s['price'] / s['sqft']) / med_psf[(s['kind'], s['beds'])] <= 1.8]
    print('dropped as not a normal sale:', before - len(sales))
    loan_share = sum(1 for s in sales if s['loan']) / len(sales)

    since = (AS_OF - D.timedelta(days=180)).isoformat()

    def psf_stats(rows):
        v = [s['price'] / s['sqft'] for s in rows]
        if not v:
            return None
        q1, med, q3 = quart(v)
        return dict(med=round(med), q1=round(q1), q3=round(q3), n=len(v))

    # ---------- 2. Ejari rents 2026 ----------
    rents = C.defaultdict(list)       # (project, kind, beds) -> [(amount, 'New'|'Renew')]
    crents = C.defaultdict(list)      # (kind, beds)
    with open(ejari_path, newline='', encoding='utf-8') as fh:
        for r in csv.DictReader(fh):
            if r['area_name_en'] != 'Al Yelayiss 2' or r['contract_start_date'][:4] != '2026':
                continue
            if r['property_usage_en'] != 'Residential' or r['ejari_property_type_en'] not in ('Flat', 'Villa'):
                continue
            b, a = EJ_BEDS.get(r['ejari_property_sub_type_en']), f(r['annual_amount'])
            if not b or not a or a < 15000 or a > 600000:
                continue
            k = kind_of(r['ejari_property_type_en'])
            crents[(k, b)].append((a, r['contract_reg_type_en']))
            if r['project_name_en']:
                rents[(r['project_name_en'].strip(), k, b)].append((a, r['contract_reg_type_en']))

    def rent_stats(rows):
        if not rows:
            return None
        new = [a for a, t in rows if t == 'New']
        ren = [a for a, t in rows if t == 'Renew']
        return dict(all=round(S.median([a for a, _ in rows])), new=round(S.median(new)) if new else None,
                    renew=round(S.median(ren)) if ren else None, n=len(rows))

    # ---------- buildings ----------
    by_b = C.defaultdict(list)
    for s in sales:
        by_b[(s['project'], s['kind'])].append(s)
    buildings = []
    for (project, kind), rows in sorted(by_b.items(), key=lambda x: -len(x[1])):
        name = pretty(project, kind)
        b = dict(id=slug(name), name=name, kind=kind, n=len(rows), types=[], psf={}, rent={}, sales=[])
        for beds in ['S', '1', '2', '3', '4', '5']:
            rb = [s for s in rows if s['beds'] == beds]
            if not rb:
                continue
            sizes = C.Counter(s['sqft'] for s in rb)
            top = sorted(sz for sz, _ in sizes.most_common(6))
            b['types'].append(dict(beds=beds, sizes=top, n=len(rb)))
            recent = [s for s in rb if s['date'] >= since]
            st = psf_stats(recent)
            if st:
                b['psf'][beds] = st
            yr = psf_stats(rb)
            b.setdefault('psfYear', {})[beds] = yr['med']
            rs = rent_stats(rents.get((project, kind, beds), []))
            if rs:
                b['rent'][beds] = rs
        for s in sorted(rows, key=lambda s: s['date'], reverse=True):
            b['sales'].append([s['date'], s['beds'], s['sqft'], s['price'], s['loan']])
        buildings.append(b)

    # ---------- community ----------
    com = dict(psf={}, rent={}, newPsf={}, medianPrice={}, priceToRent={}, history={}, monthly={}, monthlyFull={})
    for kind in ('flat', 'th'):
        for beds in ['S', '1', '2', '3', '4', '5']:
            key = f'{kind}|{beds}'
            rb = [s for s in sales if s['kind'] == kind and s['beds'] == beds]
            recent = [s for s in rb if s['date'] >= since]
            st = psf_stats(recent if len(recent) >= 3 else rb)
            if st:
                com['psf'][key] = st
                com['medianPrice'][key] = round(S.median([s['price'] for s in (recent if len(recent) >= 3 else rb)]))
            rs = rent_stats(crents.get((kind, beds), []))
            if rs:
                com['rent'][key] = rs
                if key in com['medianPrice']:
                    com['priceToRent'][key] = round(com['medianPrice'][key] / rs['all'], 1)
            op = [o['price'] / o['sqft'] for o in offplan if o['kind'] == kind and o['beds'] == beds]
            if len(op) >= 5:
                com['newPsf'][key] = round(S.median(op))
            mf = C.Counter(int(s['date'][5:7]) for s in rb)
            if rb:
                com['monthlyFull'][key] = [mf[m] for m in range(1, 13)]
    allm = C.Counter(int(s['date'][5:7]) for s in sales)
    com['monthlyFull']['all'] = [allm[m] for m in range(1, 13)]
    com['loanShare'] = round(loan_share, 3)

    # ---------- 3. half-sample: history and like-for-like monthly counts ----------
    hist = C.defaultdict(list)
    mon = C.defaultdict(C.Counter)
    with open(half_path, newline='', encoding='utf-8') as fh:
        for r in csv.DictReader(fh):
            if r['area_name_en'] != 'Al Yelayiss 2' and 'town square' not in (r['master_project_en'] or '').lower():
                continue
            if r['property_sub_type_en'] not in ('Flat', 'Villa') or r['trans_group_en'] != 'Sales':
                continue
            if r['procedure_name_en'] != 'Sell' or r['reg_type_en'] != 'Existing Properties':
                continue
            y, m = int(r['instance_date'][:4]), int(r['instance_date'][5:7])
            beds, val = BEDS.get(r['rooms_en']), f(r['actual_worth'])
            if y < 2021 or not beds or not val:
                continue
            key = f"{kind_of(r['property_sub_type_en'])}|{beds}"
            hist[(key, f"{y}H{1 if m <= 6 else 2}")].append(val)
            if y in (2025, 2026):
                mon[key][(y, m)] += 1
                mon['all'][(y, m)] += 1
    halves = [f'{y}H{h}' for y in range(2021, 2027) for h in (1, 2)]
    for key in com['psf']:
        row = [[h, round(S.median(hist[(key, h)])), len(hist[(key, h)])] for h in halves if len(hist[(key, h)]) >= 5]
        if row:
            com['history'][key] = row
    for key, c in mon.items():
        com['monthly'][key] = {'2025': [c[(2025, m)] for m in range(1, 13)], '2026': [c[(2026, m)] for m in range(1, 13)]}

    data = dict(meta=dict(asOf=AS_OF.isoformat(), community='Town Square', rentalYield=0.0718,
                          lastFullMonth=11, calibration=CALIBRATION,
                          rates=ILLUSTRATIVE),
                buildings=buildings, community=com)
    js = 'window.DATA = ' + json.dumps(data, separators=(',', ':')) + ';\n'
    open(out_path, 'w', encoding='utf-8').write(js)
    print('buildings', len(buildings), '| resales', len(sales), '| loan share', round(loan_share, 3), '| bytes', len(js))
    for k in ('flat|1', 'flat|2', 'th|3'):
        print(k, 'psf', com['psf'].get(k), 'median', com['medianPrice'].get(k), 'rent', com['rent'].get(k),
              'new', com['newPsf'].get(k), 'p/r', com['priceToRent'].get(k))
        print('   history', com['history'].get(k))
        print('   monthly', com['monthly'].get(k), 'full', com['monthlyFull'].get(k))
    z = next(b for b in buildings if b['id'] == 'zahra-apartments')
    print('zahra', z['types'], z['psf'], z['rent'])


if __name__ == '__main__':
    main(*sys.argv[1:5])
