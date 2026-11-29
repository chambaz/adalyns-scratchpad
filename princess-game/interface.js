const RescueUI = (() => {
  function mount(mountain) {
    const canvas = document.getElementById('game');
    const shell = document.querySelector('.game-shell');
    const title = mountain ? 'Mountain Rescue' : 'Moonkey Rescue';
    const chapter = mountain ? '02' : '01';
    const location = mountain ? 'Mountain Pass' : 'Enchanted Forest';
    const story = mountain ? 'Cross the mountain pass, free your friends, and outsmart Giant Hans.' :
      'Find the Moon Key, free your unicorn and dragon, and slip past Prince Hans.';
    const objectives = [
      ['keyCollected','Moon Key'], ['unicornFreed','Unicorn'], ['dragonFreed','Dragon'],
    ];
    const allies = [['christophJoined','Christoph'], ['svenJoined','Sven'], ['sledFound','Sleigh']];
    const goalMarkup = (list) => list.map(([id, label]) =>
      '<span class="goal" data-goal="' + id + '"><i></i>' + label + '</span>').join('');

    document.body.classList.toggle('mountain',mountain);
    shell.insertAdjacentHTML('beforebegin',
      '<header class="topbar">' +
      '<div class="brand"><span class="crest" aria-hidden="true">❄</span><div>Princess Adalyn<small>THE MOON KEY ADVENTURE</small></div></div>' +
      '<nav aria-label="Chapters"><a href="index.html"' + (!mountain?' aria-current="page"':'') + '>Forest</a>' +
      '<a href="index-2.html"' + (mountain?' aria-current="page"':'') + '>Mountains</a></nav>' +
      '<button class="secondary" id="guide-open" type="button" aria-label="How to play">How to Play</button></header>');
    shell.insertAdjacentHTML('afterend',
      '<footer class="controls" aria-label="Keyboard controls"><span class="section-label"><i></i> CONTROLS</span>' +
      '<div class="control"><strong>Move</strong><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span class="control-alt"> / Arrows</span></span></div>' +
      '<div class="control"><strong>Frost dash</strong><span><kbd>SHIFT</kbd></span></div>' +
      '<div class="control"><strong>Interact</strong><span><kbd>SPACE</kbd></span></div>' +
      '<div class="control"><strong>Ride</strong><span><kbd>F</kbd></span></div>' +
      '<div class="control-region"><small>CHAPTER ' + chapter + '</small>' + location + '</div></footer>');
    shell.insertAdjacentHTML('beforeend',
      '<section class="cover" id="cover" aria-label="Game start"><div class="cover-body">' +
      '<div class="eyebrow"><i></i> CHAPTER ' + chapter + ' / ' + location.toUpperCase() + '</div>' +
      '<h1>' + (mountain?'MOUNTAIN':'MOONKEY') + '<br><em>RESCUE</em></h1>' +
      '<p>' + story + '</p><div class="cover-actions"><button id="begin" class="primary" type="button">Begin Rescue</button>' +
      '<span>Press <kbd>ENTER</kbd></span></div></div>' +
      '<div class="art-place"><b aria-hidden="true">✦</b><div><small>RESCUE ZONE</small>' + location + '</div></div></section>' +
      '<section class="ending" id="ending" aria-label="Rescue result" hidden><div class="ending-card">' +
      '<div class="eyebrow"><i></i><span id="outcome-label"></span></div><h2 id="outcome-title"></h2><p id="outcome-copy"></p>' +
      '<div class="ending-actions"><button id="again" class="primary" type="button">Try Again</button>' +
      '<a href="index-2.html" class="primary" id="next-chapter" hidden>Play Mountain Rescue</a></div></div></section>');
    document.body.insertAdjacentHTML('beforeend',
      '<dialog id="field-guide"><div class="guide-head"><div class="eyebrow"><i></i> FIELD GUIDE</div>' +
      '<button id="guide-close" class="secondary" type="button" aria-label="Close guide">×</button></div><h2>HOW TO PLAY</h2>' +
      '<p><b>Follow the Moon Key marker.</b> Move with WASD or the arrows. Find the key, use Space at each cage, then head to the gate.</p>' +
      '<p><b>Watch Hans.</b> When the orange warning appears, dodge sideways with Shift. The frost dash recharges on its own.</p>' +
      '<p><b>Take to the air.</b> Press F to ride after freeing the unicorn. Press F again over clear ground to land. Land before opening cages.</p>' +
      (mountain?'<p><b>Look for friends.</b> Use Space to recruit Christoph and Sven, or pick up the sleigh for a speed boost.</p>':'') +
      '<p class="guide-keys"><kbd>ESC</kbd> Pause <kbd>R</kbd> Restart</p><button id="guide-done" class="primary" type="button">Got It</button></dialog>');

    const byId = (name) => document.getElementById(name);
    const hud=byId('hud');
    hud.hidden=true;
    hud.innerHTML='<div class="hud-top"><div class="quest glass"><div class="quest-top">' +
      '<span class="section-label"><i></i> RESCUE OBJECTIVES</span><strong id="objective-count">0 / 3</strong></div>' +
      '<div class="goals">' + goalMarkup(objectives) + '</div>' +
      (mountain?'<div class="goals allies">' + goalMarkup(allies) + '</div>':'') +
      '</div><button id="pause-game" class="secondary glass" type="button" aria-label="Pause rescue"><span class="pause-glyph" aria-hidden="true"></span></button></div>' +
      '<div class="world-marker glass" id="world-marker"><i aria-hidden="true">✦</i><span></span></div>' +
      '<div class="hud-bottom"><div class="route glass"><span class="compass" aria-hidden="true">▲</span><div>' +
      '<small>NEXT OBJECTIVE</small><strong id="next-objective"></strong></div><strong id="objective-range"></strong></div>' +
      '<div class="dash glass"><small>FROST DASH <kbd>SHIFT</kbd></small><span><i id="dash-meter"></i></span></div></div>' +
      '<p class="status glass" id="status" aria-live="polite"></p>' +
      '<div class="touch-controls" aria-label="Touch controls"><div class="dpad">' +
      '<button type="button" class="glass" data-move="w" aria-label="Move up">▲</button><button type="button" class="glass" data-move="a" aria-label="Move left">◀</button>' +
      '<button type="button" class="glass" data-move="s" aria-label="Move down">▼</button><button type="button" class="glass" data-move="d" aria-label="Move right">▶</button></div>' +
      '<div class="touch-actions"><button type="button" class="glass" data-move="shift">Dash</button><button type="button" class="glass" data-action="ride">Ride</button>' +
      '<button type="button" class="glass interact" data-action="interact">Interact</button></div></div>';
    const dash=byId('dash-meter'), next=byId('next-objective'), range=byId('objective-range'), compass=hud.querySelector('.compass');
    const count=byId('objective-count'), status=byId('status'), marker=byId('world-marker'), markerText=marker.querySelector('span');
    const goals=[...hud.querySelectorAll('[data-goal]')];
    const cover=byId('cover'), ending=byId('ending'), dialog=byId('field-guide');
    const begin=byId('begin'), again=byId('again'), nextChapter=byId('next-chapter');
    const set = (el,value) => {if(el.textContent!==value)el.textContent=value;};
    let mode='intro', actions, shown, guideReturn;
    const projected=new THREE.Vector3();

    function start() {
      if (!actions) return;
      mode='play';
      cover.hidden=true;
      ending.hidden=true;
      hud.hidden=false;
      actions.start?.();
      canvas.focus({preventScroll:true});
    }

    function show(kind) {
      if(mode==='intro'||shown===kind)return;
      shown=kind;
      const won=kind==='won', paused=kind==='paused';
      mode=paused?'pause':'result';
      actions?.clear();
      hud.hidden=true;
      ending.hidden=false;
      set(byId('outcome-label'),paused?'ADVENTURE PAUSED':won?'RESCUE COMPLETE':'RESCUE INTERRUPTED');
      set(byId('outcome-title'),paused?'TAKE A BREATHER':won?'YOU DID IT!':'HANS CAUGHT YOU');
      set(byId('outcome-copy'),paused?'Your progress is right where you left it.':
        won? mountain?'Everyone made it back to the castle.': 'You brought the unicorn and dragon safely through the Moon Gate.' :
        'Dash sideways when the orange warning appears, then keep moving while Hans recovers.');
      const advance=won&&!mountain;
      nextChapter.hidden=!advance;
      set(again,paused?'Resume Rescue':won?'Play Again':'Try Again');
      again.classList.toggle('secondary',advance);
      again.classList.toggle('primary',!advance);
      (advance?nextChapter:again).focus({preventScroll:true});
    }

    function resume() {
      shown=undefined;
      mode='play';
      ending.hidden=true;
      hud.hidden=false;
      canvas.focus({preventScroll:true});
    }

    function connect(handlers) {
      actions=handlers;
      begin.addEventListener('click',start);
      again.addEventListener('click',()=>{
        if(mode==='pause')resume();
        else restart();
      });
      byId('pause-game').addEventListener('click',()=>show('paused'));
      byId('guide-open').addEventListener('click',()=>{
        actions.clear();
        guideReturn=document.activeElement;
        dialog.showModal();
      });
      byId('guide-close').addEventListener('click',()=>dialog.close());
      byId('guide-done').addEventListener('click',()=>dialog.close());
      dialog.addEventListener('close',()=>guideReturn?.focus({preventScroll:true}));
      window.addEventListener('blur',actions.clear);
      document.addEventListener('visibilitychange',()=>{
        if(document.hidden && mode==='play')show('paused');
      });
      for(const button of hud.querySelectorAll('[data-move]')) {
        button.addEventListener('pointerdown',(event)=>{
          event.preventDefault();
          button.setPointerCapture(event.pointerId);
          actions.move(button.dataset.move,true);
        });
        for(const type of ['pointerup','pointercancel','lostpointercapture']) {
          button.addEventListener(type,()=>actions.move(button.dataset.move,false));
        }
      }
      for(const button of hud.querySelectorAll('[data-action]')) {
        button.addEventListener('click',()=>actions[button.dataset.action]());
      }
    }

    function restart() {
      actions.reset();
      shown=undefined;
      start();
    }

    function keyboard(event, key) {
      if(dialog.open)return false;
      if(key==='escape' && (mode==='play'||mode==='pause')){
        event.preventDefault();
        if(!event.repeat)(mode==='play'?show('paused'):resume());
        return false;
      }
      if(key==='enter' && mode==='intro' && !(event.target instanceof HTMLElement && event.target.closest('button,a'))){
        event.preventDefault();
        if(!event.repeat)start();
        return false;
      }
      if(key==='r' && mode!=='intro'){
        if(!event.repeat)restart();
        return false;
      }
      return mode==='play' && !((key===' '||key==='enter') && event.target instanceof HTMLElement && event.target.closest('button,a'));
    }

    function update(state, objective, player, camera, warning, charge) {
      if(mode!=='play')return;
      for(const goal of goals)goal.classList.toggle('done',!!state[goal.dataset.goal]);
      set(count,objectives.filter(([name])=>state[name]).length + ' / 3');
      const note=warning?'Hans is about to lunge. Dodge sideways!':state.message;
      set(status,note);
      status.classList.toggle('danger',warning);
      const dx=objective.position.x-player.x,dz=objective.position.z-player.z;
      set(next,objective.label);
      set(range,Math.ceil(Math.hypot(dx,dz))+' m');
      compass.style.transform='rotate('+Math.atan2(dx,-dz)+'rad)';
      dash.style.transform='scaleX('+charge+')';
      projected.copy(objective.position);
      projected.y=6.8;
      projected.project(camera);
      const width=canvas.clientWidth,height=canvas.clientHeight;
      const x=(projected.x*.5+.5)*width,y=(.5-projected.y*.5)*height;
      marker.hidden=projected.z>1||x<62||x>width-62||y<84||y>height-90;
      marker.style.left=x+'px';
      marker.style.top=y+'px';
      set(markerText,objective.label);
    }

    function renderer() {
      try {
        return new THREE.WebGLRenderer({canvas, antialias:true, alpha:false});
      } catch (error) {
        cover.querySelector('p').textContent = 'This rescue needs WebGL. Turn on graphics acceleration or open it in a browser that supports WebGL.';
        begin.disabled=true;
        begin.textContent='WebGL Unavailable';
        cover.querySelector('.cover-actions > span').hidden=true;
        throw error;
      }
    }

    return {connect,keyboard,update,show,renderer,
      get active(){return !dialog.open && (mode==='play'||mode==='result');}};
  }

  return {mount};
})();
