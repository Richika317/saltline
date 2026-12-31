"""5つのマップを1枚ずつ読み込み、ボットだけの試合を90秒進める。詰まっていないか、出撃地点と経路が足りているか、対称かを見る"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parent.parent
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); pg = b.new_page(viewport={'width': 320, 'height': 180}); err = []; pg.on('pageerror', lambda e: err.append(str(e)))
    pg.route('**/fonts.g*/**', lambda r: r.abort()); pg.add_init_script('window.requestAnimationFrame=f=>0'); pg.goto((ROOT / 'build/standalone_test.html').as_uri(), wait_until='commit'); pg.wait_for_function('window.SALT', timeout=90000, polling=200)
    bad = 0
    for m in sys.argv[1:] or pg.evaluate('Object.keys(SALT.MAPS)'):
        r = pg.evaluate("""m=>{const G=SALT;G.loadMap(m);let nan=0;G.worldG.traverse(o=>{if(o.isMesh)for(const v of o.geometry.attributes.position.array)if(v!==v)nan++});
          const key=b=>[b.x0,b.y0,b.z0,b.x1,b.y1,b.z1].map(v=>v.toFixed(2)).join(),K=new Set(G.boxes.map(key)),asym=G.boxes.filter(b=>!K.has(key({x0:-b.x1,x1:-b.x0,y0:b.y0,y1:b.y1,z0:-b.z1,z1:-b.z0}))).length;
          G.setup(true);let still=0,N=0;const lp=new Map(),where={},seen=new Set();for(let i=0;i<5400;i++){G.step(1/60);if(i%120==0)for(const a of G.a){seen.add((a.pos.x/6|0)+','+(a.pos.z/6|0));const l=lp.get(a);if(l&&a.alive&&l.d==a.d){N++;if(Math.hypot(l.x-a.pos.x,l.z-a.pos.z)<.5){still++;const k=a.pos.x.toFixed(0)+','+a.pos.y.toFixed(1)+','+a.pos.z.toFixed(0);where[k]=(where[k]||0)+1}}lp.set(a,{x:a.pos.x,z:a.pos.z,d:a.d})}}
          return {nan,asym,nodes:G.goNodes.length,sp:G.SP.map(s=>s.length),still,N,sc:G.g.sc,area:seen.size,where:Object.entries(where).sort((a,b)=>b[1]-a[1]).slice(0,4)}}""", m)
        ok = not r['nan'] and r['still'] < r['N'] * .10 and min(r['sp']) > 20 and sum(r['sc']) > 12; bad += not ok; print(m, 'ok' if ok else 'NG', r)
    print('errors', err[:4]); b.close(); sys.exit(bool(bad or err))
