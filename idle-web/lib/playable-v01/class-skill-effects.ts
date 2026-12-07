import * as THREE from 'three';
import {skillElement} from '../gameplay/skill-targets.mjs';
type Point={x:number;y:number;z:number};
type Plan={code:string;kind:string;area:number;hits:number;companion?:string};
type Burst={object:THREE.Object3D;age:number;life:number;start:THREE.Vector3;end?:THREE.Vector3;grow:number;geometry:THREE.BufferGeometry;material:THREE.MeshBasicMaterial|THREE.LineBasicMaterial};
/** Lightweight local visual recreation; original model packages are used by the separate summon renderer. */
export class ClassSkillEffects{
  private bursts:Burst[]=[];
  constructor(private scene:THREE.Scene){}
  private add(geometry:THREE.BufferGeometry,color:number,position:Point,life:number,grow=0,end?:Point,line=false){
    const material=line?new THREE.LineBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending}):new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
    const object=line?new THREE.Line(geometry,material as THREE.LineBasicMaterial):new THREE.Mesh(geometry,material as THREE.MeshBasicMaterial);object.position.set(position.x,position.y,position.z);this.scene.add(object);
    this.bursts.push({object,geometry,material,age:0,life,start:object.position.clone(),end:end?new THREE.Vector3(end.x,end.y,end.z):undefined,grow});return object;
  }
  cast(plan:Plan,caster:Point,target:Point){
    const element=skillElement(plan.code),color=element==='fire'?0xff8b35:element==='ice'?0x8eeaff:element==='lightning'?0xb9b4ff:element==='poison'?0x93ef71:plan.kind==='heal'?0xa8ffc9:0xffe3a0;
    const at={x:target.x,y:target.y+20,z:target.z},origin={x:caster.x,y:caster.y+30,z:caster.z};
    if(plan.kind==='heal'||plan.kind==='buff'||plan.kind==='resurrection'||plan.kind==='agony'){
      const ring=this.add(new THREE.RingGeometry(12,14,36),color,{x:caster.x,y:caster.y+2,z:caster.z},1.2,2);ring.rotation.x=-Math.PI/2;
      for(let i=0;i<8;i++){const a=i*Math.PI/4;this.add(new THREE.OctahedronGeometry(2),color,{x:caster.x+Math.cos(a)*22,y:caster.y+8,z:caster.z+Math.sin(a)*22},1.2,0,{x:caster.x+Math.cos(a)*22,y:caster.y+65,z:caster.z+Math.sin(a)*22});}return;
    }
    if(element==='lightning'){
      const points=[];for(let i=0;i<=12;i++){const t=i/12;points.push(new THREE.Vector3((at.x-origin.x)*t+(i%2?5:-5),(at.y-origin.y)*t+Math.sin(i)*7,(at.z-origin.z)*t));}
      this.add(new THREE.BufferGeometry().setFromPoints(points),color,origin,.5,0,undefined,true);
    }else if(element==='ice'){
      for(let i=0;i<Math.min(12,plan.area?10:4);i++){const a=i*2.4,r=plan.area?Math.min(plan.area*.6,60)*Math.sqrt(i/10):8;this.add(new THREE.ConeGeometry(5,30,5),color,{x:at.x+Math.cos(a)*r,y:target.y+12,z:at.z+Math.sin(a)*r},1,1);}
    }else if(plan.code==='SKILL_M_METEO'){
      for(let i=0;i<5;i++){const a=i*2.4;this.add(new THREE.IcosahedronGeometry(10),color,{x:at.x+Math.cos(a)*40,y:at.y+220+i*20,z:at.z+Math.sin(a)*40},.7,0,{x:at.x+Math.cos(a)*40,y:at.y,z:at.z+Math.sin(a)*40});}
    }else if(element||['SKILL_HOLY_BOLT','SKILL_MULTISPARK','SKILL_VIGOR_BALL','SKILL_SWORD_BLAST','SKILL_MECHANIC_BOMB'].includes(plan.code)){
      for(let i=0;i<Math.min(6,plan.hits);i++)this.add(new THREE.IcosahedronGeometry(element==='fire'?5:3,1),color,{x:origin.x+i*3,y:origin.y+i*2,z:origin.z},.45,0,at);
    }else{
      for(let i=0;i<Math.min(6,plan.hits);i++){const slash=this.add(new THREE.TorusGeometry(18+i*3,1.3,3,24,Math.PI*1.3),color,at,.5,1);slash.rotation.set(.6,i*.8,.4+i*.5);}
    }
    if(plan.area){const ring=this.add(new THREE.RingGeometry(4,7,36),color,{x:target.x,y:target.y+2,z:target.z},.8,Math.min(plan.area,150)/7);ring.rotation.x=-Math.PI/2;}
  }
  update(dt:number){for(let i=this.bursts.length-1;i>=0;i--){const b=this.bursts[i];b.age+=dt;const t=Math.min(1,b.age/b.life);if(b.end)b.object.position.lerpVectors(b.start,b.end,t);b.object.scale.setScalar(1+b.grow*t);b.material.opacity=(1-t)*.8;if(t>=1){b.object.removeFromParent();b.geometry.dispose();b.material.dispose();this.bursts.splice(i,1);}}}
  dispose(){for(const b of this.bursts){b.object.removeFromParent();b.geometry.dispose();b.material.dispose();}this.bursts=[];}
}
