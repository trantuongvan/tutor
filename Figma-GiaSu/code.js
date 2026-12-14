async function run(){
const get=async id=>{const n=await figma.getNodeByIdAsync(id);if(!n)throw Error(id);return n};
const show=s=>figma.showUI('<pre style="font:14px monospace;white-space:pre-wrap">'+s.replace(/</g,'&lt;')+'</pre>',{width:1050,height:520});
if(figma.currentPage.id!=='0:1'||figma.root.name!=='ProjectAppThueGiaSu')throw Error('File');
const lines=[];
const p=figma.currentPage, root=await get('931:8790'),txt=n=>n.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible&&t.isVisible!==false),ts=n=>txt(n).map(t=>t.characters).join('|'),rx=n=>(n.reactions||[]).flatMap(r=>r.actions||[]).map(a=>a.destinationId||a.type).join(','),links=n=>n.findAll(t=>!!rx(t)),list=p.children.filter(n=>/Tìm gia sư|SelectSubject|SelectClass|Danh sách gia sư|Quét gia sư|Trang chủ$/i.test(n.name));const sec=await get('1304:12381'),[sub,en,cls,ready,scan,res]=sec.children;
const field=(n,s)=>txt(n).find(t=>t.characters.trim()===s),write=async(t,s)=>{if(!t)throw Error(s);await figma.loadFontAsync(t.fontName);t.characters=s},go=async(n,d,ov=false)=>n.setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[{type:'NODE',navigation:ov?'OVERLAY':'NAVIGATE',transition:null,destinationId:d.id}]}]),to=(n,id)=>links(n).find(t=>rx(t)==id),clear=async n=>n.setReactionsAsync([]),row=(n,s)=>field(n,s).parent;
const grade=txt(ready)[7];await write(grade,'Lớp 12');grade.textAutoResize='WIDTH_AND_HEIGHT';await go(to(ready,'957:7362'),scan);await go(to(scan,'946:12367'),ready);
await scan.setReactionsAsync([{trigger:{type:'AFTER_TIMEOUT',timeout:1.2},actions:[{type:'NODE',navigation:'NAVIGATE',destinationId:res.id,transition:null}]}]);
lines.push(ts(ready),links(sub).map(t=>rx(t)).join('|'));
let title=txt(res);await write(title[0],'Tiếng Anh lớp 12');await write(title[1],'Gia sư trong bán kính 10km');await write(title[5],'3 gia sư');
let old=res.findAll(n=>n.name==='Card Profile'),group=old[0].parent,main=group.parent;
let mai=(await get('1183:9126')).clone();group.appendChild(mai);mai=mai.detachInstance();
let han=(await get('1095:10410')).clone();group.appendChild(han);
const profile=await get('905:6167');for(let n of links(mai))if(rx(n)!=='905:9823')await clear(n);await go(mai,profile);
let j=0;for(let c of [mai,old[0],han]){c.x=old[0].x;c.y=48+225*j++;if(c!==mai)for(let l of links(c))await clear(l);for(let t of txt(c))if(['Toán','Hóa học'].includes(t.characters.trim()))t.parent.visible=false;let s=field(c,'Tiếng Anh');await write(s,'Tiếng Anh lớp 12');s.textAutoResize='WIDTH_AND_HEIGHT';s.parent.resize(126,s.parent.height);lines.push(ts(c))}
for(let c of old.slice(1))c.remove();
main.children.find(n=>n.name.includes('Phân trang')).remove();for(let l of links(res))if(['1123:12607','1003:11520','1095:9604'].includes(rx(l)))await clear(l);
await go(to(root,'931:10358'),sub,true);p.selection=[root];figma.viewport.scrollAndZoomIntoView([root]);lines.push(ts(res),links(res).map(rx).join(' '));figma.showUI('<pre style="font:13px/15px monospace;white-space:pre-wrap">'+lines.join('\n').replace(/</g,'&lt;')+'</pre>',{width:1100,height:630})}run().catch(e=>figma.showUI('<pre>'+String(e)+' '+String(e.stack)+'</pre>',{width:650,height:160}))