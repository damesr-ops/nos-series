// Tomes d'une série de livres ou de BD, d'après le catalogue de la BnF (gratuit, sans clé).
// Chaque notice donne un nom de série, un numéro et un titre ; on garde pour chaque numéro le titre le plus fréquent.
const BNF='https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&recordSchema=unimarcXchange&maximumRecords=100&startRecord=';
const uni=x=>String(x??'').replace(/&/g,'et').replace(/œ/gi,'oe').replace(/ø/gi,'o').normalize('NFD').replace(/[^\p{L}\d]/gu,'').toLowerCase();
const sansArt=t=>uni(String(t).replace(/^\s*(les|le|la|l'|l’|un|une)\s*(?=\S)/i,'').replace(/^aventures? (de |d'|d’)/i,'')).replace(/\s/g,'');
const cqlMots=t=>String(t).replace(/["\\]/g,' ').replace(/['’]/g,' ').replace(/\s+/g,' ').trim();
async function bnfPage(cql,debut){
  for(let i=0;;i++){
    const c=new AbortController(),m=setTimeout(()=>c.abort(),45000);
    try{const f=await fetch(BNF+debut+'&query='+encodeURIComponent(cql),{signal:c.signal});if(!f.ok)throw 0;
      const x=new DOMParser().parseFromString(await f.text(),'text/xml');return{n:+x.getElementsByTagNameNS('*','numberOfRecords')[0]?.textContent||0,l:bnfLire(x)}}
    catch(e){if(i)throw e}finally{clearTimeout(m)}
  }
}
function bnfLire(x){ // -> [{s:série, n:numéro, t:titre, y:année, a:auteur}]
  const R=[];
  for(const r of x.getElementsByTagNameNS('*','record')){
    if(r.parentNode.localName!=='recordData')continue;
    const F={};for(const f of r.children)if(f.localName==='datafield')(F[f.getAttribute('tag')]??=[]).push([...f.children].map(z=>[z.getAttribute('code'),z.textContent.replace(/[\u0080-\u009f]/g,'').trim()]));
    const v=(f,k)=>f?.find(z=>z[0]===k)?.[1],T=F['200']?.[0];if(!T)continue;
    const lg=(F['101']?.[0]||[]).filter(z=>z[0]==='a').map(z=>z[1]);if(lg.length&&(lg[0]!=='fre'||lg.length>1))continue;
    const ti=v(T,'a')||'',i=v(T,'i')||'',h=v(T,'h')||'',e=v(T,'e')||'';
    if(/int[ée]grale|coffret|édition de luxe|hors[- ]s[ée]rie|livre-jeu|roman d'après|agenda|cahier/i.test([ti,i,h,e,v(T,'b')].join(' ')))continue;
    const A=(F['700']||F['701']||F['702']||[])[0],a=A?[v(A,'b'),v(A,'a')].filter(Boolean).join(' '):'',am=[...(F['700']||[]),...(F['701']||[]),...(F['702']||[])].map(f=>uni(v(f,'a'))).filter(Boolean),ro=/\broman\b/i.test(e+i),y=+/(19|20)\d\d/.exec((F['210']||F['214']||F['219']||[]).map(f=>v(f,'d')).join(' '))?.[0]||null;
    const vus=new Set(),mets=(s,no,t)=>{const m=/^\D*(\d{1,3})(?!\d)/.exec(no||'');if(!s||!m||/[-–\/]\s*\d|\bet\b/.test(no))return;const n=+m[1],k=sansArt(s)+n;if(!n||vus.has(k))return;vus.add(k);
      t=t.replace(/\s*\/.*$/,'').trim();if(sansArt(t)===sansArt(s))t='';R.push({s:s.replace(/\s*\(.*$|[.,;:\s]+$/g,'').trim(),n,t,y,a,am,ro})};
    if(h)mets(ti,h,i);
    for(const g of['461','225','410'])for(const f of F[g]||[])mets(v(f,'t')||v(f,'a'),v(f,'v'),sansArt(ti)===sansArt(v(f,'t')||v(f,'a')||'')?i:ti);
  }
  return R;
}
function bnfSeries(R,q){ // regroupe par série ; q : nom cherché
  const S=new Map(),k0=sansArt(q);
  for(const r of R){const k=sansArt(r.s);if(!k.includes(k0))continue;if(!S.has(k))S.set(k,[]);S.get(k).push(r)}
  const plus=l=>{const m=new Map();for(const x of l)if(x)m.set(x,(m.get(x)||0)+1);return[...m].sort((a,b)=>b[1]-a[1])[0]?.[0]||''};
  return[...S].map(([k,l])=>{
    const bd=l.filter(r=>!r.ro);if(bd.length>l.length/2)l=bd; // romans tirés d'une BD : numérotés à part
    const N=new Map();for(const r of l){if(!N.has(r.n))N.set(r.n,new Map());const m=N.get(r.n),c=uni(r.t).replace(/\s/g,'');if(!m.has(c))m.set(c,{t:[],v:0,y:9999});const o=m.get(c);o.t.push(r.t);o.v++;if(r.y&&r.y<o.y)o.y=r.y}
    const P=[];for(const[n,m]of N)for(const[c,o]of m)P.push({n,c,v:o.v,t:plus(o.t),y:o.y===9999?null:o.y});
    P.sort((a,b)=>!a.c-!b.c||b.v-a.v||(a.y||9999)-(b.y||9999)||a.n-b.n);
    const pris=new Map(),tit=new Set();for(const p of P){if(pris.has(p.n)||p.c&&tit.has(p.c))continue;pris.set(p.n,p);if(p.c)tit.add(p.c)}
    let ns=[...pris.keys()].sort((a,b)=>a-b),max=0;for(const n of ns){if(n-max>6&&max)break;max=n}
    const L=[];for(let n=1;n<=max;n++){const p=pris.get(n);L.push([n,p?.t||'',p?.y||null])}
    return{nom:plus(l.map(r=>r.s)),aut:plus(l.map(r=>r.a)),am:[...new Set(l.flatMap(r=>r.am))].map(a=>[a,l.filter(r=>r.am.includes(a)).length]).filter(x=>x[1]>1||l.length<9).sort((a,b)=>b[1]-a[1]).slice(0,6).map(x=>x[0]).join(' '),L,v:l.length,ex:k===k0,sur:L.filter(x=>pris.has(x[0])).length}
  }).filter(s=>s.L.length>1&&s.sur>1).sort((a,b)=>b.ex-a.ex||b.v-a.v).slice(0,6);
}
async function chercheSerie(q,avance){
  const cql=`bib.title all "${cqlMots(q)}" and bib.doctype any "a" and bib.language any "fre"`,p=await bnfPage(cql,1),R=p.l,n=Math.min(p.n,900),D=[];
  for(let d=101;d<=n;d+=100)D.push(d);
  let f=1;const tot=D.length+1;avance?.(f,tot);
  await Promise.all([0,1,2,3].map(async()=>{while(D.length){const d=D.shift();R.push(...(await bnfPage(cql,d)).l);avance?.(++f,tot)}}));
  return bnfSeries(R,q);
}
async function serieDuLivre(titre,auteur){ // noms de séries possibles pour un livre
  const nom=(auteur||'').split(/,| et | & /)[0].trim().split(' ').pop(),p=await bnfPage(`bib.title all "${cqlMots(titre)}"${nom?` and bib.author all "${cqlMots(nom)}"`:''} and bib.doctype any "a"`,1),m=new Map(),t=uni(titre);
  for(const r of p.l)if(uni(r.t)===t||uni(r.s+' '+r.t).includes(t)){const k=sansArt(r.s);if(!m.has(k))m.set(k,{s:r.s,v:0});m.get(k).v++}
  return[...m.values()].sort((a,b)=>b.v-a.v).slice(0,4).map(x=>x.s);
}
