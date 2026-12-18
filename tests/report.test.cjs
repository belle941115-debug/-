const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
function fixture() {
  const context=vm.createContext({addEventListener(){},Blob,TextEncoder});
  const run=code=>vm.runInContext(code,context);
  for(const name of ["stat-engine","charts","publication","missing-data","workspace","report"]) run(fs.readFileSync(path.join(__dirname,"..",name+".js"),"utf8"));
  run(`
    S.vars=[{name:"age",type:"num"},{name:"g",type:"cat"},{name:"score",type:"num"}];
    S.rows=[["10","A","3"],["12","B","4"],["13","A","5"],["15","B","NA"],["16","","8"],["NA","A","9"]].map(([age,g,score])=>({age,g,score}));
    const box={type:"box",x:"age",group:"g"}, hist={type:"hist",x:"age"};
    resetFigures();
  `);
  return run;
}
test("chart identity ignores inactive fields, distinguishes group and Y selections",()=>{
  const run=fixture();
  assert.equal(run('chartKey(hist)===chartKey({...hist,y:"score",group:"g"})'),true);
  assert.equal(run('chartKey(box)===chartKey({...box,group:""})'),false);
  assert.equal(run('chartKey({type:"scatter",x:"age",y:"score"})===chartKey({type:"scatter",x:"age",y:"age"})'),false);
});
test("chart-specific denominators exclude missing pairs and missing group values",()=>{
  const run=fixture();
  assert.match(run("makeExplorer(hist).note"),/有效資料 5 筆/);
  assert.match(run("makeExplorer(box).note"),/有效資料 4 筆/);
  assert.match(run('makeExplorer({type:"scatter",x:"age",y:"score"}).note'),/有效資料 4 筆/);
  run('S.rows[0].age="bad";S.rows[2].age=""');
  assert.throws(()=>run("makeExplorer(box)"),/至少 3 筆/);
});
test("project round trip retains captions and independent layout, discards markup and duplicates",()=>{
  const run=fixture();
  run(`const project=validateWorkspace(JSON.parse(JSON.stringify({
    format:"bionova-workspace",version:1,id:"work",name:"report",state:{
      vars:S.vars, rows:S.rows,log:[],results:[],missCodes:[],formState:{method:"desc",p:{}},
      figures:[{...box,caption:"分組",svg:"unsafe"},hist,box,null,{type:"__proto__",x:"age"}],
      figureFormats:[{...box,options:{labels:["Age (years)"],pt:7,width:89},categories:makeExplorer(box).categories},
        {...hist,options:{width:183,pt:8,dpi:300}}],includeCurrent:false
    }
  })));resetFigures(project.state)`);
  assert.equal(run("WORK.figures.length"),2);
  assert.equal(run("WORK.figures[0].caption"),"分組");
  assert.equal(run("WORK.figures[0].svg"),undefined);
  assert.equal(run("makeExplorer(box).options.labels[0]"),"Age (years)");
  assert.equal(run("makeExplorer(hist).options.width"),183);
  assert.equal(run("WORK.includeCurrent"),false);
  run("resetFigures()");
  assert.equal(run("WORK.figures.length + WORK.figureFormats.length"),0);
  assert.equal(run("WORK.includeCurrent"),true);
});
test("regenerating a figure never silently reassigns old labels after cleaning",()=>{
  const run=fixture();
  run('WORK.figureFormats.push({...box,options:{labels:["A","B"]},categories:makeExplorer(box).categories});S.rows[0].g="C"');
  assert.equal(run("makeExplorer(box).changed"),true);
  assert.equal(run("makeExplorer(box).options"),null);
  run("S.vars[1].excluded=true");
  assert.throws(()=>run("makeExplorer(box)"),/暫不分析/);
  run("S.vars.shift()");
  assert.throws(()=>run("makeExplorer(hist)"),/已刪除/);
});
test("DOCX contains linked PNG, editable table, escaped text and valid ZIP directory",async()=>{
  const run=fixture();
  const file=run(`WordReport.pack(WordReport.paragraph("A&B < 3")+WordReport.table([[{head:true,text:"分組",span:1}]])+WordReport.picture(1,100,120,"圖說",true),[new Uint8Array([137,80,78,71])])`);
  const bytes=Buffer.from(await file.arrayBuffer());
  const end=bytes.length-22,count=bytes.readUInt16LE(end+10);
  assert.equal(count,5);
  let pos=bytes.readUInt32LE(end+16);
  const entries=new Map();
  for(let i=0;i<count;i++) {
    assert.equal(bytes.readUInt32LE(pos),0x02014b50);
    const offset=bytes.readUInt32LE(pos+42),len=bytes.readUInt16LE(pos+28),size=bytes.readUInt32LE(pos+20);
    assert.equal(bytes.readUInt32LE(offset),0x04034b50);
    const start=offset+30+len;
    entries.set(bytes.toString("utf8",pos+46,pos+46+len),bytes.subarray(start,start+size).toString());
    pos+=46+len;
  }
  assert.equal(pos,end);
  assert.match(entries.get("word/document.xml"),/A&amp;B &lt; 3.*<w:tbl>.*分組.*r:embed="rId1"/);
  assert.match(entries.get("word/_rels/document.xml.rels"),/media\/image1.png/);
  assert.ok(entries.has("word/media/image1.png"));
});
