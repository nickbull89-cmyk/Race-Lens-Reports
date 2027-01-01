"""Reproduce Race Lens public forward settlement metrics from fields.csv and runners.csv."""
from pathlib import Path
import argparse, collections, csv, datetime, json
from fractions import Fraction
def read(path):
    with path.open(encoding='utf-8',newline='') as f:return list(csv.DictReader(f))
def group(seq):
    g=collections.defaultdict(list)
    for key,rank in seq:
        if rank!='':g[Fraction(rank)].append(key)
    return g
def slots(g,n):
    weights={}
    for _,ids in sorted(g.items()):
        if not n:break
        k=min(len(ids),n);n-=k
        weights.update((i,Fraction(k,len(ids))) for i in ids)
    return weights
def metrics(g,pos):
    a,b=slots(g,1),slots(g,3)
    return (sum(v for i,v in a.items() if pos.get(i)=='1'),sum(v for i,v in a.items() if pos.get(i) in ('1','2','3')),sum(v for i,v in b.items() if pos.get(i)=='1'),sum(v for i,v in b.items() if pos.get(i) in ('1','2','3')),sum(b.values()))
def add(a,b):return tuple(x+y for x,y in zip(a,b))
def verify(root):
    f,r=read(root/'fields.csv'),read(root/'runners.csv')
    assert len({x['race_id'] for x in f})==len(f)
    assert len({x['runner_id'] for x in r})==len(r)
    by=collections.defaultdict(list)
    for x in r:by[x['race_id']].append(x)
    assert set(by)<={x['race_id'] for x in f}
    counts=collections.Counter();sums=collections.defaultdict(lambda:(0,0,0,0,0));versions=set()
    for x in f:
        rid=x['race_id'];rows=by[rid];status=x['cohort_status'];counts[status]+=1
        if status=='HELD_PROVISIONAL':
            assert not rows and x['model_version']=='' and int(x['market_matched'])==0
            continue
        original={y['runner_id'] for y in rows if y['in_frozen_field']=='1'}
        final={y['runner_id'] for y in rows if y['in_official_starter_roster']=='1'}
        assert len(original)==int(x['original_field_size']) and len(final)==int(x['official_starters'])
        assert len(original-final)==int(x['removed']) and len(final-original)==int(x['added'])
        assert all((y['official_finish']!='')==(y['runner_id'] in final) for y in rows)
        assert all((y['settlement_status']=='STARTED')==(y['runner_id'] in final) for y in rows)
        rank=group((y['runner_id'],y['frozen_rank']) for y in rows)
        assert sum(map(len,rank.values()))==int(x['ranked_runners'])
        assert {i for ids in rank.values() for i in ids}<=original
        book={y['runner_id']:y['original_win_decimal'] for y in rows if y['original_win_decimal']!=''}
        complete=bool(book) and set(book)==original and all(Fraction(v)>1 for v in book.values())
        assert complete==bool(int(x['original_market_book']))
        if complete:
            assert x['bookmaker']=='Bet365'
            assert datetime.datetime.fromisoformat(x['market_observed_at'])<=datetime.datetime.fromisoformat(x['frozen_at'])
            assert datetime.datetime.fromisoformat(x['market_checked_at'])<=datetime.datetime.fromisoformat(x['frozen_at'])
            counts['ORIGINAL_COMPLETE_BOOK']+=1
        assert datetime.datetime.fromisoformat(x['frozen_at'])<datetime.datetime.fromisoformat(x['scheduled_off'])
        if status=='UNRANKED':
            assert not rank and int(x['market_matched'])==0;continue
        assert status in ('EXACT','CHANGED') and status==('EXACT' if original==final else 'CHANGED')
        assert min(rank)==1
        versions.add(x['model_version'])
        pos={y['runner_id']:y['official_finish'] for y in rows if y['in_official_starter_roster']=='1'}
        m=metrics(rank,pos);sums['FULL_RANKED']=add(sums['FULL_RANKED'],m);counts['FULL_RANKED']+=1
        sums[status]=add(sums[status],m)
        matched=status=='EXACT' and complete
        assert bool(int(x['market_matched']))==matched
        if matched:
            counts['MARKET_MATCHED']+=1
            sums['MATCHED_RL']=add(sums['MATCHED_RL'],m)
            sums['MATCHED_MARKET']=add(sums['MATCHED_MARKET'],metrics(group(book.items()),pos))
        else:
            counts['NOT_MARKET_MATCHED']+=1;sums['NOT_MARKET_MATCHED']=add(sums['NOT_MARKET_MATCHED'],m)
    assert len(versions)==1,'Do not pool model versions'
    assert counts['FULL_RANKED']==counts['EXACT']+counts['CHANGED']==counts['MARKET_MATCHED']+counts['NOT_MARKET_MATCHED']
    return {'official_fields':len(f),'runner_rows':len(r),'version':next(iter(versions)),'counts':dict(counts),'metric_order':['rank1_win','rank1_top3','winner_in_top3','top3_placed','top3_slots'],'credits':{k:[float(v) for v in z] for k,z in sums.items()}}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('directory',nargs='?',type=Path,default=Path(__file__).resolve().parent);a=p.parse_args()
    print(json.dumps(verify(a.directory),indent=2))
