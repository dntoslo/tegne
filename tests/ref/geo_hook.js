// Testkrok: geometrien som 3D, fasader og ark bygger på, avrundet til 0,1 mm (regresjonstesten for tak)
window.DNTTegn._geo=()=>{const q=x=>(Math.round(x*10)/10).toFixed(1),out={faces:{},hlr:{},mesh:[]};
 const looks={N:{x:0,y:1},S:{x:0,y:-1},E:{x:1,y:0},W:{x:-1,y:0}};
 for(const[k,l]of Object.entries(looks)){const sc=sceneFaces(l,{pattern:'full'});
  out.faces[k]=sc.faces.map(f=>f.id+':'+f.grp+':'+f.rings.map(r=>r.map(p=>p.map(q).join(',')).join(' ')).join('|')).sort();
  out.hlr[k]=hlr(sc,l).map(s=>[s.ly,s.dash||'',...s.a.map(q),...s.b.map(q)].join(',')).sort()}
 if(R){build3D();R.grp.updateMatrixWorld(true);const v=new THREE.Vector3();
  R.grp.traverse(o=>{if(!o.geometry||!o.geometry.attributes.position)return;const a=o.geometry.attributes.position,ix=o.geometry.index,pts=[];
   for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);pts.push(q(v.x*1000)+','+q(v.y*1000)+','+q(v.z*1000))}
   const tri=ix?Array.from(ix.array).map(i=>pts[i]):pts;out.mesh.push((o.isMesh?'M':'L')+':'+(o.userData.id||(o.parent&&o.parent.userData.id)||'')+':'+tri.join(' '))});out.mesh.sort()}
 return out};
