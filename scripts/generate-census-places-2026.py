#!/usr/bin/env python3
"""Reproduce compact Census Places fixtures from the pinned official ZIP. Offline only."""
import argparse
import csv
import hashlib
import io
import json
import re
import zipfile
from collections import defaultdict
from pathlib import Path

ARCHIVE_SHA = 'af678e2d990827c89ee39b98c82de6e90b693c7361ff0e559ae3076670dd2863'
TEXT_SHA = 'e10cb8004732684fa2a75b9d6030c6c9171674d6b112cff29dbc1bc31a9b82fa'
TYPES = {'00':'','21':'borough','25':'city','37':'municipality','43':'town','47':'village','53':'city and borough','55':'comunidad','57':'CDP','62':'zona urbana','CG':'consolidated government','CN':'corporation','MG':'metropolitan government','UC':'urban county','UG':'unified government'}
ENCODE = {key:'0123456789ABCDE'[index] for index,key in enumerate(TYPES)}
EXPECTED = 32363

def digest(value): return hashlib.sha256(value).hexdigest()
def json_compact(value): return json.dumps(value,ensure_ascii=False,separators=(',',':'))

def generate(archive, output):
    if digest(archive.read_bytes()) != ARCHIVE_SHA: raise ValueError('Unexpected Gazetteer archive hash')
    with zipfile.ZipFile(archive) as bundle:
        if bundle.namelist() != ['2026_Gaz_place_national.txt']: raise ValueError('Unexpected source member')
        text = bundle.read('2026_Gaz_place_national.txt')
    if digest(text) != TEXT_SHA: raise ValueError('Unexpected Gazetteer text hash')
    source=list(csv.DictReader(io.StringIO(text.decode('utf-8')),delimiter='|'))
    if len(source)!=EXPECTED or len({r['GEOID'] for r in source})!=EXPECTED: raise ValueError('Unexpected source row counts')
    grouped=defaultdict(list); fips={}; canonical=[]
    for row in source:
        state,geoid,name,lsad,funcstat=[row[k] for k in ('USPS','GEOID','NAME','LSAD','FUNCSTAT')]
        if not re.fullmatch('[A-Z]{2}',state) or not re.fullmatch('[0-9]{7}',geoid) or lsad not in TYPES or not re.fullmatch('[A-Z]',funcstat) or '\n' in name or '\r' in name: raise ValueError('Malformed source record')
        if fips.setdefault(state,geoid[:2])!=geoid[:2]: raise ValueError('Inconsistent state FIPS')
        suffix=' '+TYPES[lsad] if TYPES[lsad] else ''
        if suffix and not name.endswith(suffix): raise ValueError('Cannot losslessly encode LSAD name')
        base=name[:-len(suffix)] if suffix else name
        if base+suffix!=name: raise ValueError('Name round-trip failed')
        grouped[state].append(ENCODE[lsad]+funcstat+geoid[2:]+base)
        canonical.append((geoid,state,name,lsad,funcstat))
    if len(grouped)!=52:raise ValueError('Unexpected jurisdictions')
    projection=''.join('|'.join((state,geoid,name,lsad,status))+'\n' for geoid,state,name,lsad,status in sorted(canonical)).encode('utf-8')
    print('CANONICAL PROJECTION SHA256',digest(projection))
    output.mkdir(parents=True,exist_ok=True)
    shards=[];current={}
    for state in sorted(grouped):
        record=[fips[state],'\n'.join(grouped[state])]
        next_group={**current,state:record}
        if current and len(json_compact(next_group).encode('utf-8'))>70000:
            shards.append(current);current={state:record}
        else: current=next_group
    if current:shards.append(current)
    for n,shard in enumerate(shards):
        path=output/f'censusPlaces2026Data{n:02d}.mjs'
        path.write_text('// Generated from pinned U.S. Census Bureau 2026 National Places Gazetteer. Do not edit.\nexport default '+json_compact(shard)+';\n',encoding='utf-8')
        print(path.name,path.stat().st_size,digest(path.read_bytes()))
    print('SHARDS',len(shards),'ROWS',len(source),'JURISDICTIONS',len(grouped))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('archive',type=Path);parser.add_argument('output',type=Path);args=parser.parse_args();generate(args.archive,args.output)
