/* Physical-size exports. The geometry comes from the analysis snapshot, never a screenshot. */
"use strict";
const PaperFiles = (() => {
  function pixels(mm, dpi, ratio) {
    if (!(mm >= 70 && mm <= 220 && [300,600].includes(dpi) && ratio > 0 && Number.isFinite(ratio))) throw Error("請確認圖寬與解析度。");
    const w = Math.round(mm * dpi / 25.4), h = Math.round(w * ratio);
    return {w, h, safe: h > 0 && h <= 16000 && w*h <= 24000000};
  }
  function crc(data) {
    let n = -1;
    for (const b of data) {
      n ^= b;
      for (let j = 0; j < 8; j++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    }
    return (n ^ -1) >>> 0;
  }
  // Replace the browser's default 96 dpi with physical pixels per metre (PNG pHYs).
  function png(bytes, dpi) {
    const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const chunk = new Uint8Array(21), d = new DataView(chunk.buffer);
    d.setUint32(0,9); d.setUint32(4,0x70485973);
    d.setUint32(8,Math.round(dpi/0.0254)); d.setUint32(12,d.getUint32(8)); chunk[16]=1;
    d.setUint32(17,crc(chunk.subarray(4,17)));
    const parts = [bytes.subarray(0,8)];
    for (let i=8; i<bytes.length;) {
      const end = i+12+view.getUint32(i), type = view.getUint32(i+4);
      if (end>bytes.length) throw Error("無法讀取 PNG 區塊。");
      if (type !== 0x70485973) parts.push(bytes.subarray(i,end));
      if (type === 0x49484452) parts.push(chunk);
      i=end;
    }
    return new Blob(parts,{type:"image/png"});
  }
  // TIFF 6.0 LZW. Encode RGB in independent strips, MSB first.
  function lzw(rgba) {
    let dict = new Map(), next = 258, bits = 9, buf = 0, used = 0, prefix = -1;
    const out = [];
    const write = code => {
      buf = (buf << bits) | code; used += bits;
      while (used >= 8) { used -= 8; out.push((buf >>> used) & 255); }
    };
    write(256);
    for (let i=0; i<rgba.length; i++) {
      if (i % 4 === 3) continue;
      const v=rgba[i];
      if (prefix < 0) { prefix=v; continue; }
      const k=(prefix<<8)|v, found=dict.get(k);
      if (found !== undefined) { prefix=found; continue; }
      write(prefix); dict.set(k,next++); prefix=v;
      if (next === 1<<bits && bits < 12) bits++;
      if (next >= 4094) { write(256); dict.clear(); bits=9; next=258; }
    }
    if (prefix >= 0) write(prefix);
    if (next === (1<<bits)-1 && bits < 12) bits++;
    write(257);
    if (used) out.push((buf << (8-used)) & 255);
    return Uint8Array.from(out);
  }
  function tiff(w,h,dpi,getRows) {
    const step=32, count=Math.ceil(h/step), strips=[];
    for(let y=0;y<h;y+=step) strips.push(lzw(getRows(y,Math.min(step,h-y))));
    const tags=13, bits=8+2+tags*12+4, res=bits+6, offsets=res+8, sizes=offsets+4*count;
    const head=new Uint8Array(sizes+4*count), view=new DataView(head.buffer);
    const u16=(i,v)=>view.setUint16(i,v,true), u32=(i,v)=>view.setUint32(i,v,true);
    u16(0,0x4949);u16(2,42);u32(4,8);u16(8,tags);
    let p=10;
    function tag(id,type,n,v) { u16(p,id);u16(p+2,type);u32(p+4,n);u32(p+8,v);p+=12; }
    tag(256,4,1,w);tag(257,4,1,h);tag(258,3,3,bits);tag(259,3,1,5);tag(262,3,1,2);
    tag(273,4,count,count===1?head.length:offsets);tag(277,3,1,3);tag(278,4,1,step);
    tag(279,4,count,count===1?strips[0].length:sizes);tag(282,5,1,res);tag(283,5,1,res);
    tag(284,3,1,1);tag(296,3,1,2);
    for (let i=0;i<3;i++) u16(bits+2*i,8);
    u32(res,dpi);u32(res+4,1);
    let offset=head.length;
    strips.forEach((b,i)=>{u32(offsets+4*i,offset);u32(sizes+4*i,b.length);offset+=b.length;});
    return new Blob([head,...strips],{type:"image/tiff"});
  }
  return { pixels, png, tiff, crc };
})();
if (typeof module !== "undefined" && module.exports) module.exports = PaperFiles;

const Publication = (() => {
  const palettes = {
    color:["#0069A6","#BA4B00","#00795F","#8C4488","#735B00","#303943"],
    gray:["#161616","#626262","#393939","#828282","#484848","#262626"]
  };
  const originals = new WeakMap();
  const ns = "http://www.w3.org/2000/svg";
  const defaults = {width:89, dpi:600, pt:6.5, palette:"color", font:"sans", labels:[]};
  function options(x = {}) {
    return {
      width:x.width>=70 && x.width<=220 ? +x.width : 89,
      dpi:x.dpi===300 ? 300 : 600,
      pt:[5,5.5,6,6.5,7,8,9,10,11,12].includes(x.pt) ? x.pt : 6.5,
      palette:x.palette==="gray" ? "gray" : "color", font:x.font==="serif" ? "serif" : "sans",
      labels:Array.isArray(x.labels) ? x.labels.map(v=>typeof v==="string"?v.slice(0,140):"") : []
    };
  }
  function serialize(svg) {
    const copy = svg.cloneNode(true);
    copy.removeAttribute("class"); copy.removeAttribute("style");
    return new XMLSerializer().serializeToString(copy);
  }
  const editable = svg => [...svg.querySelectorAll("text.ttl, text.lbl")].filter(t=>!/^AUC = |^切點 /.test(t.textContent));
  function fields(svg) {
    const values = new Map();
    editable(svg).forEach(el => {
      const key = (el.classList.contains("ttl") ? el.hasAttribute("transform") ? "Y" : "X" : "label") + ":" + el.textContent;
      if (!values.has(key)) values.set(key,{name:el.textContent, kind:key.startsWith("X:")?"X 軸與單位":key.startsWith("Y:")?"Y 軸與單位":"圖例或標籤", nodes:[]});
      values.get(key).nodes.push(el);
    });
    return [...values.values()];
  }
  // Use the final physical width to calculate font sizes. Refit the artboard for long labels.
  function layout(source, settings) {
    const o = options(settings), svg=source.cloneNode(true);
    const {width:W,height:H}=source.viewBox.baseVal;
    const palette=palettes[o.palette], mono=o.palette==="gray", ink="#17191C";
    const colors = {ink,muted:"#373B40",surface:"#FFFFFF",bad:mono?ink:"#AA2437",warn:mono?"#666666":"#8C5700",ok:"#00795F",accent:palette[0]};
    palette.forEach((v,i)=>colors["c"+(i+1)]=v);
    const family=o.font==="serif"?"Times New Roman, Times, Noto Serif TC, serif":"Arial, Helvetica, Noto Sans TC, PingFang TC, Microsoft JhengHei, sans-serif";
    svg.removeAttribute("class");svg.removeAttribute("style");
    svg.setAttribute("width",W);svg.setAttribute("height",H);
    const labels=fields(svg);
    labels.forEach(({nodes},i)=>{ if(o.labels[i]?.trim()) for(const el of nodes) el.textContent=o.labels[i].trim(); });
    const text=[...svg.querySelectorAll("text")], titles=new Set(svg.querySelectorAll(".ttl"));
    const keys=[...svg.querySelectorAll(".series-key")];
    const yTitles=[...titles].filter(el=>el.hasAttribute("transform"));
    const yTicks=[...svg.querySelectorAll("text.tk[text-anchor=end]")].filter(t=>+t.getAttribute("x")<W*.25);
    const panel=svg.querySelector("rect.panel");
    const dataMarks=[...svg.querySelectorAll("circle,rect,path,line")].filter(el=>!el.closest(".series-key")&&!el.matches(".axis,.yaxis,.panel,.grid"));
    const bg=document.createElementNS(ns,"rect");
    bg.setAttribute("fill","#fff");
    for(const el of svg.querySelectorAll("*")) {
      // Inline presentation attributes keep the vector self-contained and editable.
      const fill=el.style.fill,weight=el.style.fontWeight;
      if(fill) el.setAttribute("fill",fill);
      if(weight) el.setAttribute("font-weight",weight);
      el.removeAttribute("style");el.removeAttribute("pathLength");
      for(const a of ["fill","stroke"]) if(el.hasAttribute(a)) el.setAttribute(a,el.getAttribute(a).replace(/var\(--([a-z0-9-]+)\)/g,(_,k)=>colors[k]||ink));
      if(el.matches(".grid,.panel")) {el.setAttribute("stroke","none");el.setAttribute("fill","none");}
      if(el.matches(".axis,.yaxis,.refline")) {el.setAttribute("stroke",ink);el.setAttribute("stroke-width","1.2");}
      if(el.matches("text")) {
        if(!el.hasAttribute("fill")) el.setAttribute("fill",ink);
        el.setAttribute("font-family",family);
        if(el.matches(".bar-percent")) el.setAttribute("fill","#fff");
      }
      if(el.localName==="rect") el.removeAttribute("rx");
      el.removeAttribute("class");
    }
    const host=document.createElement("div");
    host.style.cssText="position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;overflow:hidden;width:1px;height:1px";
    document.body.append(host); host.append(svg);
    let left=0,top=0,width=W,height=H,warning="";
    try {
      const origin=el=>el.transform.baseVal.consolidate()?.matrix;
      const start=keys.map(k=>{const m=origin(k);return {x:m.e,y:m.f};});
      const topOfPlot=panel ? +panel.getAttribute("y") : start.length ? Math.max(...start.map(t=>t.y))+21 : 0;
      for(let iteration=0;iteration<5;iteration++) {
        const size = width * o.pt * 25.4 / (72*o.width);
        for(const el of text) el.setAttribute("font-size",size.toFixed(3));
        if(keys.length) {
          let x=start[0].x,y=topOfPlot-20;
          const rows=[[]];
          for (const key of keys) {
            const space=key.getBBox().width + Math.max(17,1.4*size);
            if(x>start[0].x && x+space>W+2) {rows.push([]);x=start[0].x;}
            rows.at(-1).push({key,x}); x+=space;
          }
          rows.reverse().forEach((row,j)=>row.forEach(it=>it.key.setAttribute("transform",`translate(${it.x} ${y-j*Math.max(22,size*1.5)})`)));
        }
        for(const el of yTitles) {
          const y=origin(el).f;
          const bound=Math.min(...yTicks.map(t=>t.getBBox().x),38);
          el.setAttribute("transform",`translate(${Math.min(16,bound-size*.75)} ${y}) rotate(-90)`);
        }
        const box=svg.getBBox(), pad=Math.max(6,size*.48);
        left=Math.min(0,box.x-pad); top=Math.min(0,box.y-pad);
        const next=Math.max(W,box.x+box.width+pad)-left;
        height=Math.max(H,box.y+box.height+pad)-top;
        if (next>W*2.2) throw Error("標籤過長或字級太大，請縮短文字或增加圖寬。");
        const delta=Math.abs(next-width);width=next;
        if(delta<.2) break;
        if(iteration===4 && delta>width*.01) warning="標籤較長，實際字級可能略小。建議縮短文字或增加圖寬。";
      }
      const boxes=text.map(t=>t.getBoundingClientRect());
      if (boxes.some((a,i)=>boxes.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1))) {
        warning="偵測到文字重疊。請縮短標籤、加寬圖面或調小字級。";
      }
      if(panel) {
        const rect=panel.getBBox();
        const outside=dataMarks.some(el=>{
          const b=el.getBBox();
          return b.y+b.height>rect.y+rect.height+10 || (b.y<rect.y-10 && b.y+b.height>=rect.y);
        });
        if(outside) warning="部分圖形超出繪圖區，請先確認座標軸範圍。";
      }
    } finally { host.remove(); }
    for (const [a,v] of Object.entries({x:left,y:top,width,height})) bg.setAttribute(a,v);
    svg.prepend(bg);
    svg.setAttribute("viewBox",[left,top,width,height].join(" "));
    svg.setAttribute("width",o.width+"mm");
    svg.setAttribute("height",(o.width*height/width).toFixed(3)+"mm");
    return {svg,warning,...PaperFiles.pixels(o.width,o.dpi,height/width)};
  }
  async function raster(output, dpi, fmt) {
    const {w,h,svg,safe}=output;
    if(!safe) throw Error("點陣圖過大，請選擇 SVG 或降低解析度。");
    const copy=svg.cloneNode(true);
    copy.setAttribute("width",w);copy.setAttribute("height",h);
    const src=URL.createObjectURL(new Blob([serialize(copy)],{type:"image/svg+xml;charset=utf-8"}));
    try {
      const img=new Image();
      await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error("瀏覽器無法載入圖形，請改用 SVG。"));img.src=src;});
      const canvas=document.createElement("canvas");
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext("2d",{willReadFrequently:fmt==="tiff"});
      if(!ctx) throw Error("畫布空間不足，請降低解析度或改用 SVG。");
      ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);
      if(fmt==="tiff") return PaperFiles.tiff(w,h,dpi,(y,n)=>ctx.getImageData(0,y,w,n).data);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
      if(!blob) throw Error("無法產生 PNG，請降低解析度或改用 SVG。");
      return PaperFiles.png(new Uint8Array(await blob.arrayBuffer()),dpi);
    } finally {URL.revokeObjectURL(src);}
  }
  let session=null;
  function apply(svg, settings) {
    const original=originals.get(svg) || svg;
    const result=layout(original,settings);
    const next=result.svg;
    originals.set(next,original);
    next.setAttribute("class","chart journal-rendered");
    svg.replaceWith(next);
    return next;
  }
  function restore(result, block) {
    if(!block) return;
    block.querySelectorAll("figure").forEach((figure,i)=>{
      const svg=figure.querySelector("svg.chart"); if(!svg) return;
      const foot=figure.querySelector(".fig-foot");
      if(foot && !foot.querySelector('[data-figdl="paper"]')) foot.insertAdjacentHTML("beforeend",'<button class="btn ghost sm journal-open" type="button" data-figdl="paper">論文圖匯出</button>');
      const saved=result.paper?.[i];
      if(saved && typeof saved==="object") {
        try {apply(svg,saved);} catch { /* Preserve the original chart if an imported layout does not fit. */ }
      }
    });
  }
  function values() {
    return {width:+$("#paper-width").value, dpi:+$("#paper-dpi").value, pt:+$("#paper-size").value, font:$("#paper-font").value,
      palette:$("#paper-palette").value, labels:$$('#paper-labels input').map(e=>e.value)};
  }
  function update() {
    const o=values(), view=$("#paper-preview"), warning=$("#paper-warning");
    session.output=null; warning.textContent=""; $("#paper-feedback").textContent="";
    try {
      if(!$("#paper-width").checkValidity()) throw Error("請輸入 70 到 220 mm 的圖寬。");
      const result=layout(session.original,o);
      const h=parseFloat(result.svg.getAttribute("height"));
      view.replaceChildren(result.svg);
      $("#paper-summary").textContent=`${o.width} × ${h.toFixed(1)} mm  ·  ${result.w} × ${result.h} px  ·  ${o.dpi} dpi`;
      const notes=[result.warning, !result.safe?"點陣圖過大，請下載 SVG 或選擇 300 dpi。":"",session.stale?"這是資料修改前的分析，請確認是否需要重跑。":""];
      warning.textContent=notes.filter(Boolean).join(" ");
      session.output=result;
    } catch(e) {view.replaceChildren(); $("#paper-summary").textContent=""; warning.textContent=e.message;}
    warning.hidden=!warning.textContent;
    $$("#paper-dialog [data-paper-file]").forEach(b=>b.disabled=!session.output || b.dataset.paperFile!=="svg"&&!session.output.safe);
    $("#paper-apply").disabled=!session.output;
  }
  function reset(o) {
    for(const [id,k] of [["width","width"],["size","pt"],["dpi","dpi"],["font","font"],["palette","palette"]]) $("#paper-"+id).value=o[k];
    $("#paper-preset").value=[89,183].includes(o.width)?String(o.width):"custom";
    const labels=fields(session.original);
    $("#paper-labels").innerHTML=labels.map((f,i)=>`<label class="f">${f.kind}<input type="text" maxlength="140" value="${esc(o.labels[i] || f.name)}" placeholder="${esc(f.name)}"></label>`).join("");
    $("#paper-labels").parentElement.hidden=!labels.length;
    $("#paper-labels").parentElement.open=labels.length>0 && labels.length<=9;
    update();
  }
  function open(svg, result, index, base) {
    const original=originals.get(svg)||svg;
    session={svg,original,result,index,base,stale:result?.dataStamp && result.dataStamp!==dataStamp()};
    $("#paper-name").textContent=original.getAttribute("aria-label") || "統計分析圖";
    $("#paper-dialog").showModal();
    const saved=result?.paper?.[index] || (svg.closest("#explore-chart") && explorerPaper()) || CHART.paper || defaults;
    reset(options(saved));
    $("#paper-dialog").scrollTop=0;
  }
  function init() {
    const dialog=$("#paper-dialog");
    $("#paper-close").onclick=()=>dialog.close();
    $("#paper-reset").onclick=()=>reset(defaults);
    dialog.addEventListener("input",e=>{
      if(e.target.id==="paper-preset" && e.target.value!=="custom") {
        $("#paper-width").value=e.target.value;
        $("#paper-size").value=e.target.value==="89"?"6.5":"8";
      }
      if(e.target.id==="paper-width") $("#paper-preset").value=["89","183"].includes(e.target.value)?e.target.value:"custom";
      update();
    });
    $("#paper-apply").onclick=()=>{
      const o=options(values());
      if(!session.output) return;
      const {result,index,svg}=session;
      const explorer=svg.closest("#explore-chart");
      apply(svg,o);
      CHART.paper={...o,labels:[]}; saveChart();
      if(result) {
        if(!Array.isArray(result.paper)) result.paper=[];
        result.paper[index]=o;
      } else if(explorer) { setExplorerPaper(o); explorer.querySelector(".err")?.remove(); }
      markWorkspaceDirty();dialog.close();
      toast(result || explorer?"已套用到此圖，請儲存專案以保留設定。":"已套用到目前圖表。");
    };
    dialog.addEventListener("click",async e=>{
      const button=e.target.closest("[data-paper-file]");
      if(!button || !session.output) return;
      const {output,base}=session, fmt=button.dataset.paperFile, o=values();
      const name=base+"_"+o.width+"mm"+(fmt==="svg"?"":"_"+o.dpi+"dpi")+"."+fmt;
      const label=button.textContent;
      button.disabled=true;button.textContent="製作中…";
      try {
        const file=fmt==="svg"?new Blob([serialize(output.svg)],{type:"image/svg+xml;charset=utf-8"}):await raster(output,o.dpi,fmt);
        saveFile(name,file);
        $("#paper-feedback").textContent=`已產生 ${fmt.toUpperCase()} · ${(file.size/1048576).toFixed(2)} MB`;
      } catch(err){$("#paper-feedback").textContent=err.message;}
      finally {button.disabled=false;button.textContent=label;}
    });
    dialog.addEventListener("close",()=>{$("#paper-feedback").textContent=""; $("#paper-preview").replaceChildren();session=null;});
  }
  return {open,restore,serialize,init,options,apply,raster};
})();
if (typeof document!=="undefined") document.addEventListener("DOMContentLoaded",Publication.init);
