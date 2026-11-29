const RescuePlay = (() => {
  const angle = (dx,dz) => Math.atan2(dx,dz);
  const diff = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const clamp = (v,min,max) => Math.max(min,Math.min(v,max));
  const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

  function navigator(grid, blocked) {
    const {left,top,cols,rows,step}=grid;
    const center=(index) => ({x:left+(index%cols+.5)*step,z:top+(Math.floor(index/cols)+.5)*step});
    const cell=(x,z) => clamp(Math.floor((z-top)/step),0,rows-1)*cols + clamp(Math.floor((x-left)/step),0,cols-1);
    const clear=(from,to) => {
      const count=Math.ceil(distance(from,to)/Math.min(.45,step*.105));
      for(let i=1;i<=count;i+=1) {
        const t=i/count;
        if(blocked(from.x+(to.x-from.x)*t,from.z+(to.z-from.z)*t))return false;
      }
      return true;
    };
    let neighbors, open;
    function setNeighbors() {
      const total=cols*rows;
      open=Array.from({length:total},(_,index)=>{
        const {x,z}=center(index);
        return !blocked(x,z);
      });
      neighbors=open.map((passable,index)=>{
        if(!passable)return [];
        const choices=[index-cols,index+cols];
        if(index%cols>0)choices.push(index-1);
        if(index%cols<cols-1)choices.push(index+1);
        const here=center(index);
        return choices.filter((next)=>open[next]&&clear(here,center(next)));
      });
    }

    function route(from,to) {
      if(!neighbors)setNeighbors();
      let start=cell(from.x,from.z);
      const end=cell(to.x,to.z);
      if (!open[start]) {
        const column=start%cols,row=Math.floor(start/cols);
        const nearby=[];
        for(let z=Math.max(0,row-1);z<=Math.min(rows-1,row+1);z+=1) {
          for(let x=Math.max(0,column-1);x<=Math.min(cols-1,column+1);x+=1) {
            if(open[z*cols+x])nearby.push(z*cols+x);
          }
        }
        const accessible=nearby.filter((index)=>clear(from,center(index)));
        accessible.sort((a,b)=>distance(from,center(a))-distance(from,center(b)));
        if(!accessible.length)return [];
        start=accessible[0];
      }
      const queue=[start];
      const parents=new Int32Array(cols*rows).fill(-1);
      parents[start]=start;
      let best=start,bestDistance=Infinity;
      for(let i=0;i<queue.length;i+=1) {
        const current=queue[i], here=center(current);
        const d=distance(here,to);
        if(d<bestDistance){bestDistance=d;best=current;}
        if(current===end)break;
        for(const next of neighbors[current]) {
          if(parents[next]!==-1)continue;
          parents[next]=current;
          queue.push(next);
        }
      }
      const path=[];
      while(best!==start) {
        path.push(center(best));
        best=parents[best];
      }
      path.reverse();
      if(path.length && !clear(from,path[0]))path.unshift(center(start));
      return path;
    }
    let path=[], refresh=0, lastTarget;
    return {
      clear,
      reset(){path=[];refresh=0;lastTarget=undefined;},
      next(from,to,dt) {
        refresh-=dt;
        if(clear(from,to))return to;
        if(refresh<=0 || !lastTarget || distance(lastTarget,to)>step*1.4) {
          refresh=.40;
          path=route(from,to);
          lastTarget={x:to.x,z:to.z};
        }
        while(path.length>1 && clear(from,path[1]))path.shift();
        if(path.length && distance(from,path[0])<.14)path.shift();
        return path[0]||from;
      },
    };
  }

  function guard(config, navigation) {
    const {patrolSpeed,chaseSpeed,notice,reach,windup,dashTime,dashSpeed,recovery,grab,cone}=config;
    let phase,facing,timer,cooldown,moving;
    function reset(initialHeading) {
      phase='patrol';
      facing=initialHeading;
      timer=0;
      cooldown=.75;
      moving=false;
      navigation.reset();
    }
    reset(Math.PI);

    function update(dt, actor, player, target, aggressiveness, grounded, move) {
      cooldown=Math.max(0,cooldown-dt);
      timer=Math.max(0,timer-dt);
      moving=false;
      const gap=distance(actor,player);
      const bearing=angle(player.x-actor.x,player.z-actor.z);
      const turn=(heading,rate)=>{facing+=clamp(diff(facing,heading),-rate*dt,rate*dt);};
      if(phase==='windup') {
        if(timer>windup*.54)turn(bearing,10);
        if(timer===0){
          phase='lunge';
          timer=dashTime;
        }
      } else if(phase==='lunge') {
        move(actor.x+Math.sin(facing)*dashSpeed*dt,actor.z+Math.cos(facing)*dashSpeed*dt);
        moving=true;
        const hitAngle=diff(facing,angle(player.x-actor.x,player.z-actor.z));
        if(grounded && distance(actor,player)<grab && (Math.abs(hitAngle)<cone || distance(actor,player)<grab*.53))return true;
        if(timer===0){
          phase='recover';
          cooldown=recovery+.49;
          timer=recovery;
        }
      } else if(phase==='recover' && timer>0) {
        return false;
      } else {
        const chasing=gap<notice+aggressiveness*6;
        phase=chasing?'chase':'patrol';
        if(chasing && grounded && gap<reach && cooldown===0 && navigation.clear(actor,player)){
          phase='windup';
          facing=bearing;
          timer=windup;
          return false;
        }
        const next=navigation.next(actor,chasing?player:target,dt);
        const dx=next.x-actor.x,dz=next.z-actor.z,length=Math.hypot(dx,dz);
        if(length>.16) {
          const pace=chasing?chaseSpeed+aggressiveness*1.15:patrolSpeed;
          const travel=Math.min(length,pace*dt);
          move(actor.x+dx/length*travel,actor.z+dz/length*travel);
          turn(angle(dx,dz),8);
          moving=true;
        }
      }
      return false;
    }
    return {reset,update,get facing(){return facing;},get phase(){return phase;},
      get moving(){return moving;},get red(){return phase==='windup'||phase==='lunge';},get timer(){return timer;}};
  }

  function dash() {
    const cooldown=2.15;
    let remaining=0;
    return {
      reset(){remaining=0;},
      tick(dt, active) {
        remaining=Math.max(0,remaining-dt);
        if(active && remaining===0)remaining=cooldown;
        return remaining>cooldown-.39 ? 1.58 : 1;
      },
      get charge(){return 1-remaining/cooldown;},
    };
  }

  return {navigator,guard,dash,distance};
})();
