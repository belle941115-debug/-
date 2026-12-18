"use strict";
// A self-contained report. All formats use the same ordered figures and analysis snapshots.
const REPORT_CSS=`
body{margin:32px auto;padding:0 24px;max-width:860px;color:#172438;font:11.5pt/1.7 Arial,"Noto Sans TC",sans-serif;overflow-wrap:anywhere}
h1{font-size:21pt;margin:0 0 12px}h2{border-top:1px solid #ccd4df;margin:25px 0 10px;padding-top:14px;font-size:15pt}
h3{font-size:12pt}figure{margin:20px 0}svg{display:block;width:100%;max-width:610px;height:auto;margin:12px auto}
figcaption{color:#384760;font-size:10pt;text-align:center;margin-top:10px}
table{border-collapse:collapse;width:100%;font-size:10pt}th,td{padding:5px 8px;border-bottom:1px solid #cbd5e1;text-align:left}
h1,h2,h3,caption{break-after:avoid}figure,svg,tr{break-inside:avoid}button{display:none}
@page{size:A4;margin:18mm}
@media print{body{margin:0;padding:0}svg{max-width:100%;max-height:205mm}thead{display:table-header-group}}
`;
function reportDocument() {
  const chosen=explorerReportFragment();
  if(!S.results.length && !chosen) throw Error("請先加入圖表或執行分析。");
  const body='<h1>BioNova 生物統計分析報告</h1><p>'+today()+'　'+esc(S.source)+'（'+S.rows.length+' 筆）　資料指紋 '+fingerprint()+'　BioNova v'+esc(VERSION)+'</p>'+
    healthReportBody().replace("<h1>BioNova 資料健檢報告</h1>","<h2>資料健檢</h2>")+chosen+
    [...S.results].reverse().map(r=>resultFragment(r,true)).join("")+
    '<h2>分析步驟紀錄</h2><ol>'+S.log.map(l=>'<li>['+esc(l.t)+'] '+esc(l.kind)+'：'+esc(l.text)+'</li>').join("")+'</ol>';
  return '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>BioNova 生物統計分析報告</title><style>'+REPORT_CSS+'</style></head><body>'+body+'</body></html>';
}

// DOCX uses uncompressed ZIP entries. PNG images are already compressed.
const WordReport=(()=>{
  const encoder=new TextEncoder(), mime="application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const drawings="http://schemas.openxmlformats.org/drawingml/2006/";
  const relationships=body=>xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+body+'</Relationships>';
  const clean=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  function zip(entries) {
    const local=[],central=[];
    let offset=0,total=0;
    const u16=n=>[n&255,(n>>>8)&255],u32=n=>[...u16(n),...u16(n>>>16)];
    for(const [path,content] of entries) {
      const name=encoder.encode(path),bytes=typeof content==="string"?encoder.encode(content):content;
      const common=[20,0,0,8,0,0,0,0,33,0,...u32(PaperFiles.crc(bytes)),...u32(bytes.length),...u32(bytes.length),...u16(name.length),0,0];
      const header=new Uint8Array([80,75,3,4,...common,...name]);
      const record=new Uint8Array([80,75,1,2,20,0,...common,...Array(10).fill(0),...u32(offset),...name]);
      local.push(header,bytes);central.push(record);offset+=header.length+bytes.length;total+=record.length;
    }
    return new Blob([...local,...central,new Uint8Array([80,75,5,6,0,0,0,0,...u16(entries.length),...u16(entries.length),...u32(total),...u32(offset),0,0])],{type:mime});
  }
  function paragraph(text,kind="p") {
    const size=({h1:36,h2:29,h3:25,th:19,td:19,caption:20})[kind]||22;
    const bold=["h1","h2","h3","th"].includes(kind),cell=kind==="td" || kind==="th";
    return '<w:p><w:pPr>'+(bold&&!cell?'<w:keepNext/>':'')+'<w:spacing w:before="'+(bold&&!cell?180:0)+'" w:after="'+(cell?40:120)+'"/>'+(kind==="caption"?'<w:jc w:val="center"/>':'')+'</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Microsoft JhengHei"/>'+(bold?'<w:b/>':'')+'<w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+clean(text).replace(/\n/g,'</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r></w:p>';
  }
  function table(rows) {
    const n=Math.max(1,...rows.map(row=>row.reduce((a,c)=>a+c.span,0))),width=Math.floor(9600/n);
    const border=k=>'<w:'+k+' w:val="single" w:sz="6" w:color="65758A"/>';
    return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'+border("top")+border("bottom")+'</w:tblBorders></w:tblPr><w:tblGrid>'+('<w:gridCol w:w="'+width+'"/>').repeat(n)+'</w:tblGrid>'+
      rows.map(row=>'<w:tr><w:trPr><w:cantSplit/>'+(row.every(c=>c.head)?'<w:tblHeader/>':'')+'</w:trPr>'+row.map(c=>'<w:tc><w:tcPr><w:tcW w:w="'+width*c.span+'" w:type="dxa"/><w:gridSpan w:val="'+c.span+'"/>'+(c.head?'<w:tcBorders>'+border("bottom")+'</w:tcBorders>':'')+'</w:tcPr>'+paragraph(c.text,c.head?"th":"td")+'</w:tc>').join("")+'</w:tr>').join("")+'</w:tbl>'+paragraph("");
  }
  function picture(id,w,h,alt,caption) {
    const dims=' cx="'+w+'" cy="'+h+'"';
    return '<w:p><w:pPr>'+(caption?'<w:keepNext/>':'')+'<w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent'+dims+'/><wp:docPr id="'+id+'" name="Figure '+id+'" descr="'+clean(alt)+'"/><a:graphic><a:graphicData uri="'+drawings+'picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+id+'" name="image'+id+'.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext'+dims+'/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  }
  function pack(body,images) {
    const types=xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="'+mime+'.main+xml"/></Types>';
    const doc=xml+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="'+rel+'" xmlns:wp="'+drawings+'wordprocessingDrawing" xmlns:a="'+drawings+'main" xmlns:pic="'+drawings+'picture"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>';
    return zip([["[Content_Types].xml",types],["_rels/.rels",relationships('<Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="word/document.xml"/>')],["word/document.xml",doc],
      ["word/_rels/document.xml.rels",relationships(images.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/image" Target="media/image'+(i+1)+'.png"/>').join(""))],
      ...images.map((bytes,i)=>["word/media/image"+(i+1)+".png",bytes])]);
  }
  async function create(html) {
    const doc=new DOMParser().parseFromString(html,"text/html"),images=[],out=[];
    for(const br of doc.querySelectorAll("br")) br.replaceWith("\n");
    for(const el of doc.body.querySelectorAll("h1,h2,h3,p,li,table,svg,figcaption,pre")) {
      const tag=el.localName;
      if(el.parentElement.closest("table,svg,li")) continue;
      if(tag==="table") {
        if(el.caption) out.push(paragraph(el.caption.textContent,"h3"));
        out.push(table([...el.rows].map(row=>[...row.cells].map(c=>({head:c.localName==="th",text:c.textContent,span:c.colSpan})))));
      } else if(tag==="svg") {
        const vb=el.viewBox.baseVal, ratio=vb.height/vb.width;
        if(!Number.isFinite(ratio)||ratio<=0) throw Error("圖表尺寸有誤，請重新繪圖。");
        const mm=Math.min(169,209/ratio,/mm$/.test(el.getAttribute("width"))?parseFloat(el.getAttribute("width")):150);
        const w=Math.round(mm*300/25.4),h=Math.round(w*ratio);
        const file=await Publication.raster({w,h,svg:el,safe:w>0&&h>0},300,"png");
        images.push(new Uint8Array(await file.arrayBuffer()));
        out.push(picture(images.length,Math.round(mm*36000),Math.round(mm*ratio*36000),el.getAttribute("aria-label")||"統計圖",!!el.closest("figure")?.querySelector("figcaption")));
      } else {
        const prefix=tag==="li"?(el.parentElement.localName==="ol"?([...el.parentElement.children].indexOf(el)+1)+". ":"• "):"";
        out.push(paragraph(prefix+el.textContent,tag==="figcaption"?"caption":tag));
      }
    }
    return pack(out.join(""),images);
  }
  return {create,pack,paragraph,picture,table};
})();

if(typeof document!=="undefined") document.addEventListener("DOMContentLoaded",()=>{
  const dialog=$("#report-preview"), frame=$("#report-frame"),status=$("#report-status");
  let proof="",printing=false,working=false;
  function printProof() {
    if(!dialog.open) return;
    try { frame.contentWindow.focus();frame.contentWindow.print(); }
    catch { status.textContent="瀏覽器無法開啟列印，請下載 HTML 後開啟列印。"; }
  }
  frame.onload=()=>{if(printing && frame.contentDocument?.querySelector("h1")) {printing=false;printProof();}};
  dialog.onclose=()=>{printing=false;proof="";frame.removeAttribute("srcdoc");};
  async function act(action) {
    if(working) return;
    try {
      const html=proof||reportDocument();
      const name="BioNova_分析報告_"+today();
      if(action==="html") saveFile(name+".html",html,"text/html;charset=utf-8");
      else if(action==="word") {
        working=true;
        const buttons=[$("#dl-word"),$('[data-report="word"]')];
        buttons.forEach(b=>{b.disabled=true;b.textContent="製作中…";});
        try {saveFile(name+".docx",await WordReport.create(html));}
        finally {working=false;buttons[0].textContent="Word 文件 (.docx)";buttons[1].textContent="Word";buttons.forEach(b=>b.disabled=false);}
      } else if(dialog.open) printProof();
      else {
        proof=html;printing=action==="pdf";
        const stale=S.results.filter(r=>r.dataStamp&&r.dataStamp!==dataStamp()).length;
        status.textContent=stale?"有 "+stale+" 項分析使用舊版資料，建議先重新執行。":"共 "+S.results.length+" 項分析。Word 內含可編輯表格與 300 dpi 圖片。";
        dialog.showModal();frame.srcdoc=proof;
      }
    } catch(e) { if(dialog.open) status.textContent=e.message;else toast(e.message); }
  }
  $("#preview-report").onclick=()=>act("preview");
  $("#report-close").onclick=()=>dialog.close();
  for(const b of dialog.querySelectorAll("[data-report]")) b.onclick=()=>act(b.dataset.report);
  for(const fmt of ["pdf","word","html"]) $("#dl-"+fmt).onclick=()=>act(fmt);
});
