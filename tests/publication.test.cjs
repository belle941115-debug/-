const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
const files = require("../publication.js");
const context = vm.createContext({});
for (const file of ["stat-engine.js","charts.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "..",file),"utf8"),context);
const draw = code => vm.runInContext(code,context);
test("physical width is independent from the web preview's pixel width",()=>{
  assert.equal(files.pixels(89,600,.6).w,2102);
  assert.equal(files.pixels(183,300,.6).w,2161);
  assert.equal(files.pixels(183,600,3).safe,false);
  assert.throws(()=>files.pixels(89,96,.6));
});
test("PNG sets one physical-resolution chunk even after changing DPI",async()=>{
  const source = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64");
  const first = new Uint8Array(await files.png(source,300).arrayBuffer());
  const b = Buffer.from(await files.png(first,600).arrayBuffer());
  assert.equal(b.indexOf("pHYs"), b.lastIndexOf("pHYs"));
  assert.equal(b.readUInt32BE(b.indexOf("pHYs")+4),23622);
  assert.equal(b.readUInt32BE(b.indexOf("pHYs")+8),23622);
  assert.equal(b[b.indexOf("pHYs")+12],1);
  assert.equal(b.length,source.length+21);
});
test("TIFF has RGB samples, LZW compression, strips, and both DPI tags",async()=>{
  const b=Buffer.from(await files.tiff(120,80,600,(_,n)=>new Uint8Array(n*120*4).fill(255)).arrayBuffer());
  const tags=new Map();
  for(let i=0;i<b.readUInt16LE(8);i++) tags.set(b.readUInt16LE(10+12*i),b.readUInt32LE(18+12*i));
  assert.equal(tags.get(256),120);assert.equal(tags.get(257),80);
  assert.equal(tags.get(259),5);assert.equal(tags.get(277),3);assert.equal(tags.get(296),2);
  for(const id of [282,283]) assert.equal(b.readUInt32LE(tags.get(id))/b.readUInt32LE(tags.get(id)+4),600);
  assert.equal(b.readUInt32LE(tags.get(273)+8)+b.readUInt32LE(tags.get(279)+8),b.length);
});
test("KM at-risk counts include subjects with an event or censoring at that tick",()=>{
  const svg=draw('svgKM([{name:"A",pts:[{t:0,s:1},{t:10,s:0}],cens:[],items:[{t:2},{t:4},{t:10}]}],"Months")');
  assert.match(svg,/Number at risk/);
  assert.doesNotMatch(svg,/Log-rank/);
  assert.deepEqual([...svg.split("Number at risk")[1].matchAll(/text-anchor="middle">(\d+)<\/text>/g)].map(m=>+m[1]),[3,3,2,1,1,1]);
});
test("legends preserve full group names and line patterns, labels are escaped",()=>{
  const svg=draw('svgLines(["T0","T1"],["Control arm 1","Control arm 2"].map(name=>({name,m:[2,4],lo:[1,3],hi:[3,5]})),"Y <test>","Time (days)")');
  assert.match(svg,/Control arm 2/);assert.match(svg,/stroke-dasharray="8 4"/);
  assert.match(svg,/Time \(days\)/);assert.match(svg,/Y &lt;test&gt;/);
});
test("every plot family returns a finite vector, including constant or small-scale measurements",()=>{
  for(const expr of ['svgHist([3,3,3],"x")','svgQQ([2,3,4],"a")','svgGroups([[1,2],[3,5]],["a","b"],"x","g")','svgScatter([1,2,3],[2,3,4],"x","y")','svgBars(["A","B"],[0,2],"g")','svgStack([[0,3],[1,2]],["a","b"],["c","d"],"u","v")','svgForest([{est:2,lo:1,hi:4,name:"age"}],"OR")','svgMeans(["a"],[3],[1],[4],[2],"y","g")','svgItemR(["a"],[.36])','svgROC([{fpr:0,tpr:0},{fpr:1,tpr:1}],.5,null,"x")']){
    const svg=draw(expr);
    assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
    assert.match(svg,/^<svg .*<\/svg>$/);
  }
  assert.equal(draw('tickLabel(0.00025,[0,0.00025])'),"0.00025");
});
