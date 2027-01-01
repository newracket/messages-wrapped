"""Create the preview using only invented messages."""
from pathlib import Path
import base64, gzip, json, random
from datetime import datetime, timezone
def generate():
    rng=random.Random(123)
    channels=[['dm',n] for n in ['Mira','Jonah','Jun','Sam','Parker','Ari','Devon','Sasha']]+[['group','Board games 🎲'],['group','Taco Tuesday'],['group','Weekend crew']]
    demo={}
    ranges={}
    for year in (2024,2025,2026):
        rows=[]
        start=int(datetime(year,1,1,tzinfo=timezone.utc).timestamp())
        for day in range(340 if year==2026 else 365):
            for _ in range(rng.randrange(0,12)):
                t=start+day*86400+rng.randrange(86400)
                cid=rng.choices(range(len(channels)),[22,15,12,11,10,6,3,5,14,7,4])[0]
                service='sms' if cid==6 else 'imessage'
                for j in range(rng.randrange(2,14)):
                    t+=rng.randrange(3,290)
                    text=rng.choice(['How was your weekend?','see you later','can’t wait!!','On my way','😂😂','Sounds good','want to grab coffee?','Meet at the park','🫶','dinner at 7?','Remember the tickets','Thanks so much!','Sending photos','https://example.com','movie night 🍿','absolutely','I love it','haha','we should do this again','perfect','OK','yup','🌮','YES','hello','almost there','running late','how about tomorrow?'])
                    tap=rng.choice(['❤️','😂','👍','‼️']) if rng.random()<.08 else ''
                    rows.append([t,cid,'' if tap else text,int(text=='Sending photos' and not tap),rng.randrange(2),service,tap,t,bool(j and rng.random()<.09)])
        rows.sort()
        ranges[year]=[rows[0][0],rows[-1][0]]
        demo[year]=base64.b64encode(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0)).decode()
    Path(__file__).with_name('sample.js').write_text('window.archive='+json.dumps(dict(channels=channels,ranges=ranges,demo=demo,missing=0,matched=0))+';')
if __name__=='__main__':generate()
