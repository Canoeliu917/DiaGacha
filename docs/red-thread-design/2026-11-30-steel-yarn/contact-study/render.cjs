// Orthographic material pass over the supplied image. All geometry is in original image pixels.
const fs = require('node:fs');
const { PNG } = require('pngjs');

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const diff = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
function unit(v) {
  const l = Math.hypot(...v);
  return l < 1e-9 ? [1,0,0] : v.map(x => x/l);
}
function seedHash(x) {
  x = Math.imul(x ^ x >>> 16, 0x45d9f3b);
  return ((x ^ x >>> 16) >>> 0) / 4294967296;
}
function fiberPath(points, radius) {
  const cumulative = [0], p = [points[0]];
  for (let i=1; i<points.length; i++) {
    const len = Math.hypot(...diff(points[i], p[p.length-1]));
    if (len > 1e-5) { cumulative.push(cumulative.at(-1) + len); p.push(points[i]); }
  }
  if (p.length < 2) return [];
  const length = cumulative.at(-1), count = Math.ceil(length / clamp(radius*.38, .42, 1.15));
  let segment = 0, prevNormal = null;
  const tangents = p.map((v,i) => unit(diff(p[Math.min(p.length-1,i+1)],p[Math.max(0,i-1)])));
  const samples = [];
  for (let i=0; i<=count; i++) {
    const s = length*i/count;
    while(segment < p.length-2 && cumulative[segment+1] < s) segment++;
    const t = clamp((s-cumulative[segment])/(cumulative[segment+1]-cumulative[segment]),0,1);
    const pos = p[segment].map((v,j) => v+(p[segment+1][j]-v)*t);
    const tangent = unit(tangents[segment].map((v,j)=>v+(tangents[segment+1][j]-v)*t));
    if (!prevNormal) prevNormal = unit(cross(tangent,Math.abs(tangent[2])<.88 ? [0,0,1] : [0,1,0]));
    const binormal = unit(cross(tangent,prevNormal));
    const normal = unit(cross(binormal,tangent)); prevNormal = normal;
    samples.push({pos,tangent,normal,binormal,s});
  }
  return samples;
}

function render({plate,output,rods=[],ropes=[],opaqueBase=false}) {
  const img=PNG.sync.read(fs.readFileSync(plate)), base=img.data, w=img.width, h=img.height;
  const S=2, sw=w*S, sh=h*S, n=sw*sh;
  const depth=new Float32Array(n); depth.fill(-Infinity);
  const fragments=new Uint8Array(4*n), kinds=new Uint8Array(n), hidden=new Uint8Array(n);
  const shadow=new Uint8Array(w*h);
  const records=ropes.filter(r=>r.points.length>=2 && r.radius>0).map(r=>({...r,samples:fiberPath(r.points,r.radius)}));
  for (const rope of records) {
    const pts=rope.points,r=rope.radius, sigma=clamp(r*.65+1.25,1.2,4), reach=r+2.3*sigma;
    for (let i=1;i<pts.length;i++) {
      const a=pts[i-1],b=pts[i],ox=1.2+.24*r,oy=1.8+.36*r;
      const ax=a[0]+ox,ay=a[1]+oy,bx=b[0]+ox,by=b[1]+oy;
      const dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy;
      for(let y=Math.max(0,Math.floor(Math.min(ay,by)-reach)); y<=Math.min(h-1,Math.ceil(Math.max(ay,by)+reach));y++) {
        for(let x=Math.max(0,Math.floor(Math.min(ax,bx)-reach)); x<=Math.min(w-1,Math.ceil(Math.max(ax,bx)+reach));x++) {
          const px=x+.5-ax,py=y+.5-ay,t=L ? clamp((px*dx+py*dy)/L,0,1) : 0;
          const d=Math.max(0, Math.hypot(px-dx*t,py-dy*t)-r*.56);
          if (d>2.5*sigma) continue;
          const j=y*w+x,opacity=Math.round(38*Math.exp(-.5*d*d/(sigma*sigma)));
          if(opacity>shadow[j]) shadow[j]=opacity;
        }
      }
    }
  }
  for(let j=0;j<shadow.length;j++) if(shadow[j]){
    const f=1-shadow[j]/255; for(let k=0;k<3;k++) base[j*4+k]=Math.round(base[j*4+k]*f);
  }

  // Intersect each viewing ray with a sphere swept along AB (a finite capsule).
  // The maximising centre is displaced axially when a segment slopes toward the lens.
  function capsule(a,b,r,style){
    if(r<=0) return;
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const L=dx*dx+dy*dy, len=Math.sqrt(L+dz*dz), rad2=r*r;
    const slope=L>1e-10 ? dz/(Math.sqrt(L)*len) : 0;
    const x0=Math.max(0,Math.floor((Math.min(a[0],b[0])-r)*S));
    const x1=Math.min(sw-1,Math.ceil((Math.max(a[0],b[0])+r)*S));
    const y0=Math.max(0,Math.floor((Math.min(a[1],b[1])-r)*S));
    const y1=Math.min(sh-1,Math.ceil((Math.max(a[1],b[1])+r)*S));
    const rod=style.kind===1, hair=style.kind===3;
    for(let y=y0;y<=y1;y++) {
      const py=(y+.5)/S-a[1],row=y*sw,by=(y>>1)*w;
      for(let x=x0;x<=x1;x++){
        const px=(x+.5)/S-a[0];
        const proj=L>1e-10?(px*dx+py*dy)/L:0;
        const lateralX=px-proj*dx,lateralY=py-proj*dy;
        const disc=rad2-lateralX*lateralX-lateralY*lateralY;
        if(disc<=0) continue;
        const t=L>1e-10 ? clamp(proj+slope*Math.sqrt(disc),0,1) : dz>=0?1:0;
        const nx=px-dx*t,ny=py-dy*t, height2=rad2-nx*nx-ny*ny;
        if(height2<=0) continue;
        const nz=Math.sqrt(height2),z=a[2]+dz*t+nz,j=row+x;
        if(z<=depth[j]){
          if(!rod && kinds[j]===1) hidden[j]=1;
          continue;
        }
        const bp=(by+(x>>1))*4;
        if(rod && !style.visible && !style.forceOcclusion && !opaqueBase){
          if(Math.max(base[bp],base[bp+1],base[bp+2])>174) continue;
        }
        let rr,gg,bb;
        const dif=clamp((-.42*nx-.48*ny+.70*nz)/r,-1,1);
        if(rod){
          if(style.visible){
            const val=clamp(29+24*dif+16*Math.pow(Math.max(0,dif),12),18,79);
            rr=val*.99;gg=val*.945;bb=val*.925;
          }
        }else if(hair){
          const f=style.tone;
          rr=139+55*f;gg=18+34*f;bb=27+35*f;
        }else{
          const along=style.s+style.ds*t, side=style.lateral ? (nx*style.lateral[0]+ny*style.lateral[1])/r : 0;
          const micro=Math.sin(along*2.30+side*7.8+style.phase)*.022 + Math.cos(along*.6+side*2.3)*.012;
          const fuzz=(seedHash((y*1171+x)*23)-.5)*.055;
          const f=clamp(.71+.39*dif+micro+fuzz+style.tint,.43,1.15);
          // Highlighting is diffuse: local dye midtone is sRGB #B81B22.
          const value=Math.abs(1-f)<.022 ? 1 : f;
          const lit=Math.max(0,value-1);
          rr=184*Math.min(1,value)+96*lit;
          gg=27*Math.min(1,value**1.4)+115*lit;
          bb=34*Math.min(1,value**1.28)+117*lit;
        }
        const p=j*4;
        if(rod && !style.visible){
          depth[j]=z; kinds[j]=1; fragments[p+3]=0; continue;
        }
        if(hair){
          const al=style.opacity, old=fragments[p+3]/255, sum=al+old*(1-al);
          const oldFactor=old*(1-al);
          fragments[p]=Math.round((rr*al+fragments[p]*oldFactor)/sum);
          fragments[p+1]=Math.round((gg*al+fragments[p+1]*oldFactor)/sum);
          fragments[p+2]=Math.round((bb*al+fragments[p+2]*oldFactor)/sum);
          fragments[p+3]=Math.round(255*sum);
        }else{
          fragments[p]=Math.round(rr);fragments[p+1]=Math.round(gg);fragments[p+2]=Math.round(bb);fragments[p+3]=255;
        }
        depth[j]=z;kinds[j]=style.kind;
      }
    }
  }
  for(const rod of rods) capsule(rod.a,rod.b,rod.radius,{...rod,kind:1});

  const hairs=[];
  records.forEach((r,ri)=>{
    if(!r.samples.length) return;
    const radius=r.radius, pitch=clamp(5.0*radius,5,45), initial=seedHash(ri+97)*6.28318;
    for(let strand=0;strand<3;strand++){
      let previous=null;
      for(const sample of r.samples){
        const {pos,normal,binormal,s}=sample;
        const angle=initial+strand*2*Math.PI/3+s*2*Math.PI/pitch+.057*Math.sin(s/9+ri);
        const cos=Math.cos(angle),sin=Math.sin(angle);
        const center=pos.map((v,k)=>v+radius*.429*(normal[k]*cos+binormal[k]*sin));
        if(previous){
          const step=s-previous.s;
          const tangent=unit(diff(center,previous.center));
          capsule(previous.center,center,radius*.57,{kind:2,s:previous.s,ds:step,
            lateral:unit([-tangent[1],tangent[0],0]),phase:strand*1.9,tint:(strand-1)*.032});
        }
        previous={center,s};
      }
    }
    // Sparse short individual wool fibers. Both ends use the same physical frame as their yarn.
    let next=0,serial=0;
    for(const sample of r.samples){
      if(sample.s<next) continue;
      const key=ri*9931+serial++*17+129, rnd=i=>seedHash(key+i*971);
      next=sample.s+.72+rnd(1)*1.50;
      const angle=rnd(3)*Math.PI*2,radial=sample.normal.map((v,k)=>v*Math.cos(angle)+sample.binormal[k]*Math.sin(angle));
      const axial=(rnd(4)>.35?1:-1)*clamp(radius*(.75+rnd(5)*1.0),1.0,12);
      const height=clamp(radius*(.24+rnd(6)*.74),.42,4.5),loose=rnd(7)>.55;
      let prev;
      for(let k=0;k<=4;k++){
        const t=k/4;
        const lift=radius*.83+height*((loose?.45:0)*t+Math.sin(t*Math.PI)*.8);
        const p=sample.pos.map((v,j)=>v+radial[j]*lift+sample.tangent[j]*axial*t);
        if(prev) hairs.push([prev,p,clamp(radius*.08,.17,.34)*(1-.42*t),
          {kind:3,tone:rnd(9)*.75+.20,opacity:.26+.38*(1-t*.7)}]);
        prev=p;
      }
    }
  });
  for(const [a,b,r,style] of hairs) capsule(a,b,r,style);
  let drawn=0,occluded=0;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const bi=(y*w+x)*4;
    let r=0,g=0,b=0,active=false;
    for(let sy=0;sy<2;sy++) for(let sx=0;sx<2;sx++){
      const j=(2*y+sy)*sw+2*x+sx,k=4*j,a=fragments[k+3]/255;
      if(kinds[j]>=2) drawn++;
      if(hidden[j] && kinds[j]===1) occluded++;
      if(a) active=true;
      r+=(fragments[k]-base[bi])*a;g+=(fragments[k+1]-base[bi+1])*a;b+=(fragments[k+2]-base[bi+2])*a;
    }
    if(active){
      base[bi]=Math.round(base[bi]+r*.25);base[bi+1]=Math.round(base[bi+1]+g*.25);base[bi+2]=Math.round(base[bi+2]+b*.25);
    }
  }
  fs.writeFileSync(output,PNG.sync.write(img));
  return {width:w,height:h,supersampling:S,visibleRopeSamples:drawn,occludedRopeSamples:occluded,ropes:records.length,
    baseDye:'#B81B22',output};
}
module.exports={render};
