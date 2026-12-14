async function applyPlan(){
 const nodes={}, fonts=new Map(), edits=[], photos=[], hidden=[];
 if(figma.currentPage.id!=="0:1" || figma.root.name.trim()!=="ProjectAppThueGiaSu")throw Error("Mở trang 0:1 của ProjectAppThueGiaSu");
 for(const id of Object.keys(plan.roots)){
  const n=await figma.getNodeByIdAsync(id);
  if(!n) throw Error("Thiếu lớp "+id);
  let root=n;
  while(root.parent && root.parent.type!=="PAGE")root=root.parent;
  if(root.id!==plan.roots[id] || !root.parent || root.parent.id!=="0:1")throw Error("Sai màn hình "+id);
  nodes[id]=n;
 }
 for(const id of Object.keys(plan.pics)){
  const n=nodes[id];
  if(!["FRAME","RECTANGLE"].includes(n.type)||n.width<10||n.width>200||n.height<10||n.height>200||!Array.isArray(n.fills))throw Error("Kiểm tra ảnh "+id);
  photos.push([n,plan.pics[id]]);
 }
 for(const id of plan.hide){
  if(nodes[id].type!=="TEXT"||nodes[id].characters!=="QB")throw Error("Sai chữ viết tắt "+id);
  hidden.push(nodes[id]);
 }
 for(const [id,a,b,whole] of plan.txt){
  const n=nodes[id];
  if(n.type!=="TEXT")throw Error(id);
  const before=n.characters;
  if(!before.includes(a)&&!before.includes(b))throw Error("Dữ liệu đã thay đổi "+id);
  const after=whole?b:before.replace(a,b);
  for(const f of n.getRangeAllFontNames(0,before.length))fonts.set(JSON.stringify(f),f);
  edits.push([n,after]);
 }
 for(const f of fonts.values())await figma.loadFontAsync(f);
 const hashes=assets.map(x=>figma.createImage(figma.base64Decode(x)).hash);
 const checks=[],links=[],boxes=[];
 for(const root of figma.currentPage.children){
  if(!Object.values(plan.roots).includes(root.id))continue;
  const all=[root].concat(root.findAll(()=>true));
  for(const node of all){
   if("reactions" in node && node.reactions.length)links.push([node,JSON.stringify(node.reactions)]);
   if(node===root || node.parent===root || plan.pics[node.id]!==undefined || node.name==="Card Profile" || node.name==="Section - TutorSummaryCard")boxes.push([node,node.x,node.y,node.width,node.height]);
  }
 }
 const bio=nodes['905:6208'], oldHeight=bio.height;
 let count=0;
 function replaceText(n,v){
  const old=n.characters;
  if(old===v)return;
  if(n.fontName!==figma.mixed)n.characters=v;
  else{
   let i=0,j=0;
   while(i<old.length&&old[i]===v[i])i++;
   while(j<Math.min(old.length,v.length)-i&&old[old.length-1-j]===v[v.length-1-j])j++;
   const part=v.slice(i,v.length-j);
   if(part)n.insertCharacters(i,part,"AFTER");
   if(old.length-j>i)n.deleteCharacters(i+part.length,old.length-j+part.length);
  }
  count++;
 }
 try{
  for(const entry of edits){
   const n=entry[0];replaceText(n,entry[1]);
   if(n===bio && Math.abs(n.height-oldHeight)>0.1){
    const start=entry[1];
    const variants=[" Cô luôn sẵn sàng giải đáp thắc mắc sau giờ học."," Cô cũng hỗ trợ giải đáp bài tập sau giờ học và trao đổi với phụ huynh khi cần."," Cô cũng hỗ trợ giải đáp bài tập sau giờ học và trao đổi với phụ huynh để điều chỉnh nội dung ôn tập."," Cô hỗ trợ các em sau giờ học."," Cô hỗ trợ giải đáp bài tập 24/7."];
    for(const tail of variants){
     replaceText(n,start+tail);
     if(Math.abs(n.height-oldHeight)<0.1)break;
    }
    if(Math.abs(n.height-oldHeight)>0.1)replaceText(n,start);
    entry[1]=n.characters;
   }
  }
  for(const [n,k] of photos){
   if(n.fills.length===1&&n.fills[0].imageHash===hashes[k])continue;
   n.fills=[{type:"IMAGE",imageHash:hashes[k],scaleMode:"FILL"}];count++;
  }
  for(const n of hidden)if(n.opacity!==0){n.opacity=0;count++}
  for(const [n,v] of edits)if(n.characters!==v)throw Error(n.id);
  for(const [n,k] of photos)if(n.fills[0].imageHash!==hashes[k])throw Error(n.id);
 }catch(e){figma.closePlugin("Lỗi khi ghi "+e.message+". Nhấn Ctrl+Z để hoàn tác.");return}
 for(const [n,x,y,w,h] of boxes)if(Math.max(Math.abs(n.x-x),Math.abs(n.y-y),Math.abs(n.width-w),Math.abs(n.height-h))>0.1)checks.push(n.id);
 const changed=links.filter(pair=>JSON.stringify(pair[0].reactions)!==pair[1]);
 const report="Đã kiểm tra "+photos.length+" vị trí ảnh và "+edits.length+" trường thông tin.<br>Khung thay đổi: "+checks.length+" / "+boxes.length+"<br>Liên kết thay đổi: "+changed.length+" / "+links.length+"<br>"+checks.slice(0,16).join(", ");
 figma.showUI('<body style="font:14px/1.65 Segoe UI;padding:14px"><strong>Đồng bộ gia sư</strong><p>'+report+'</p><button onclick="parent.postMessage({pluginMessage:1},\'*\')">Đóng</button></body>',{width:400,height:270});
 figma.ui.onmessage=()=>figma.closePlugin();
}
applyPlan().catch(e=>figma.closePlugin("Chưa ghi thay đổi. "+e.message));