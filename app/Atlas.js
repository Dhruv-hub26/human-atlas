'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion, useReducedMotion } from 'framer-motion';
import { Activity, Apple, ArrowDown, ArrowLeft, ArrowRight, Bone, BookOpen, Box, Brain, ChevronRight, Crosshair, Droplet, Dumbbell, Fingerprint, HeartPulse, Layers3, Microscope, Minus, Mouse, Plus, RotateCcw, ScanLine, ScanFace, Search, ShieldPlus, Sparkles, VenusAndMars, Wind, X } from 'lucide-react';
import { assets, chapterByTopic, entries, links, systemModels, systems } from './data';

const Viewer=dynamic(()=>import('./Viewer'),{ssr:false,loading:()=> <div className="viewer-notice">Preparing 3D viewer…</div>});
const icons={Apple,Bone,Brain,Droplet,Dumbbell,Fingerprint,HeartPulse,Microscope,ShieldPlus,Sparkles,VenusAndMars,Wind};
const textbook='https://openstax.org/books/anatomy-and-physiology-2e/pages/';

export default function Atlas({ availableModels }) {
  const [selected,setSelected]=useState(null);
  const [system,setSystem]=useState(null);
  const [query,setQuery]=useState('');
  const [skin,setSkin]=useState(true);
  const [xray,setXray]=useState(true);
  const [labels,setLabels]=useState(true);
  const [isolated,setIsolated]=useState(false);
  const [recall,setRecall]=useState(false);
  const [opacity,setOpacity]=useState(.25);
  const [mode,setMode]=useState('body');
  const [command,setCommand]=useState(null);
  const input=useRef(null);
  const reduce=useReducedMotion();
  const credits=useRef(null);
  const detail=useRef(null);
  const activeSystem=system===null?null:systems[system];
  const needle=query.trim().toLowerCase();
  const results=needle?entries.filter(e=>needle.split(/\s+/).every(word=>`${e.name} ${e.terms} ${systems[e.system].name}`.toLowerCase().includes(word))):[];
  const topics=system===null?['brain','lungs','hand','heart','neuron'].map(id=>entries.find(x=>x.id===id)):entries.filter(e=>e.system===system);
  const relatedIds=selected?new Set([...(links[selected.id]??[]),...Object.entries(links).filter(([,ids])=>ids.includes(selected.id)).map(([id])=>id),...entries.filter(e=>e.system===selected.system&&e!==selected).map(e=>e.id)]):new Set();
  const relatives=[...relatedIds].map(id=>entries.find(e=>e.id===id));
  const send=action=>setCommand({action});
  function choose(id,scroll=false) {
    const entry=entries.find(e=>e.id===id);
    if(!entry)return;
    setSelected(entry);setSystem(entry.system);setQuery('');setMode('body');setRecall(false);
    if(scroll&&window.matchMedia('(max-width: 760px)').matches) {
      requestAnimationFrame(()=>detail.current?.scrollIntoView({behavior:reduce?'instant':'smooth',block:'start'}));
    }
  }
  function selectSystem(index) {
    setSystem(index);setSelected(null);setQuery('');setRecall(false);setIsolated(false);
    setMode(index===3&&availableModels.includes('nervous')?'nervous':'body');
  }
  useEffect(()=>{
    function keyboard(e) {
      if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();input.current?.focus();}
      if(e.key==='Escape')setQuery('');
    }
    window.addEventListener('keydown',keyboard);
    return ()=>window.removeEventListener('keydown',keyboard);
  },[]);
  const accent=activeSystem?.color??'#86e3fb';
  const modelView=mode!=='body';
  const stageTitle=modelView?assets[mode].label:selected?.name??activeSystem?.name??'Whole body';
  const specimens=(selected?.models.length?selected.models:systemModels[system]??[]).filter(key=>availableModels.includes(key));
  function specimenButtons() {
    if(!specimens.length)return null;
    return <div className="specimen-list">
      <h2 className="section-label">3D specimens</h2>
      {specimens.map(key=><button key={key} className="specimen-button" aria-pressed={mode===key} onClick={()=>setMode(mode===key?'body':key)}>
        <Box size={16}/>{assets[key].label}<ChevronRight size={14}/>
      </button>)}
    </div>;
  }
  return <div className="app-shell" style={{'--accent':accent}}>
    <header className="topbar flex items-center justify-between">
      <button className="brand" onClick={()=>selectSystem(null)} aria-label="Human Atlas home"><span className="brand-icon"><ScanLine size={23}/></span><span>Human <b>Atlas</b><small>ANATOMY STUDIO</small></span></button>
      <label className="search-box">
        <Search size={17}/>
        <input ref={input} value={query} type="search" placeholder="Search organs, cells, systems…" aria-label="Search organs, cells and systems" onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&results.length)choose(results[0].id,true);}}/>
        {query?<button aria-label="Clear search" onClick={()=>{setQuery('');input.current.focus();}}><X size={15}/></button>:<kbd>⌘ K</kbd>}
      </label>
      <button className="credits-button" onClick={()=>credits.current.showModal()}><BookOpen size={17}/><span>Sources</span></button>
      {needle&&<section className="search-results" aria-label="Search results"><div className="search-count" role="status">{results.length} {results.length===1?'result':'results'}</div>{results.map(e=><button key={e.id} onClick={()=>choose(e.id,true)}><span><b>{e.name}</b><small>{systems[e.system].name}</small></span><ArrowRight size={15}/></button>)}</section>}
    </header>
    <main className="atlas-layout">
      <nav className="system-panel" aria-label="Anatomy systems">
        <div className="panel-label"><Layers3 size={16}/> <span>ANATOMY LAYERS</span></div>
        <div className="system-buttons">
          <button className="system-button" aria-pressed={system===null} onClick={()=>selectSystem(null)} style={{'--tone':'#66e7d7'}}><span className="system-icon"><Box size={17}/></span>Whole body<ChevronRight size={14} className="chevron"/></button>
          {systems.map((s,i)=>{const Icon=icons[s.icon];return <button className="system-button" key={s.name} aria-pressed={system===i} onClick={()=>selectSystem(i)} style={{'--tone':s.color}}><span className="system-icon"><Icon size={16}/></span>{s.name}<ChevronRight size={14} className="chevron"/></button>;})}
        </div>
      </nav>
      <section className="stage" aria-label="Anatomy viewer">
        <div className="stage-grid"/>
        <div className="lens" aria-hidden="true"><div/><span/><i/></div><div className="view-corners" aria-hidden="true"><i/><i/><i/><i/></div>
        <div className="stage-heading">
          <span className="viewport-tag"><i/> {modelView?'3D SPECIMEN':selected&&!selected.position?'MICROSCOPIC VIEW':'ANATOMY VIEW'}</span>
          <p>{stageTitle}</p>{modelView&&<button className="return-view" onClick={()=>setMode('body')}><ArrowLeft size={13}/> Return to atlas</button>}
        </div>
        <Viewer availableModels={availableModels} selected={selected} system={system} mode={mode} skin={skin} opacity={opacity} xray={xray} labels={labels} isolated={isolated} command={command} onSelect={id=>choose(id,true)}/>
        <div className="stage-options">
          {!modelView&&(!selected||selected.position)&&<div className="orientation display-mode" aria-label="Display mode">
            <button aria-pressed={!xray} onClick={()=>setXray(false)}><Layers3 size={14}/> Anatomy</button>
            <button aria-pressed={xray} onClick={()=>setXray(true)}><ScanFace size={14}/> Scan</button>
          </div>}
          <div className="orientation" aria-label="Camera angle"><button onClick={()=>send('front')}>Front</button><button onClick={()=>send('back')}>Back</button></div>
        </div>
        <div className="region-rail" aria-label="Explore by region">
          <button aria-pressed={system===null&&!selected&&mode==='body'} onClick={()=>{selectSystem(null);send('reset');}}>Whole body</button>
          <button aria-pressed={selected?.id==='brain'} onClick={()=>choose('brain')}>Brain</button>
          <button aria-pressed={system===2} onClick={()=>selectSystem(2)}>Chest</button>
          <button aria-pressed={selected?.id==='hand'} onClick={()=>choose('hand')}>Hand</button>
        </div>
        <div className="camera-tools">
          <button aria-label="Zoom in" title="Zoom in" onClick={()=>send('in')}><Plus size={19}/></button>
          <button aria-label="Zoom out" title="Zoom out" onClick={()=>send('out')}><Minus size={19}/></button>
          <button aria-label="Reset view" title="Reset view" onClick={()=>{if(system===null&&!selected&&mode==='body')send('reset');else selectSystem(null);}}><RotateCcw size={17}/></button>
        </div>
        <div className="stage-footer"><span className="viewer-hint"><Mouse size={15}/> Drag to rotate <i/> Scroll or pinch to zoom</span>
          {!modelView&&(!selected||selected.position)&&<div className="surface-controls">{(system!==null||selected)&&<button onClick={()=>setIsolated(value=>!value)} aria-pressed={isolated}>Isolate</button>}<button onClick={()=>setLabels(x=>!x)} aria-pressed={labels}>Labels</button><button onClick={()=>setSkin(x=>!x)} aria-pressed={skin}>Surface</button><label className="opacity-label"><span>Opacity</span><input aria-label="Surface opacity" disabled={!skin} type="range" min=".05" max=".85" step=".05" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/></label></div>}
        </div>
      </section>
      <section className="detail-panel" ref={detail} aria-label="Study details">
        <div className="panel-label"><BookOpen size={16}/> <span>STUDY GUIDE</span></div>
        <motion.div key={selected?.id??activeSystem?.name??'home'} initial={reduce?false:{opacity:0,y:7}} animate={{opacity:1,y:0}} transition={{duration:.22}}>
        {selected ? <>
          <button className="back-button" onClick={()=>selectSystem(system)}><ArrowLeft size={14}/> {activeSystem.name}</button>
          <h1>{selected.name}</h1><p className="intro">{selected.summary}</p>
          <div className="lesson-box">
            <div className="lesson-heading"><h2><Activity size={17}/> How it works</h2><button className="recall-button" aria-pressed={recall} onClick={()=>setRecall(value=>!value)}>{recall?'Reveal answer':'Test recall'}</button></div>
            <p>{recall?`What does the ${selected.name.toLowerCase()} do? Say it in your own words before revealing the answer.`:selected.functionText}</p>
          </div>
          {selected.note&&<div className="lesson-box"><h2><Crosshair size={17}/> Anatomy note</h2><p>{selected.note}</p></div>}
          {specimenButtons()}
          <a className="source-link" target="_blank" rel="noreferrer" href={textbook+(chapterByTopic[selected.id]??activeSystem.chapter)+'-introduction'}>Read the OpenStax chapter <ArrowRight size={14}/></a>
          <h2 className="section-label">Related structures</h2>
          {relatives.map(e=><Topic key={e.id} entry={e} onSelect={choose}/>)}
        </>:<>
          <div className="intro-mark">{activeSystem?<Activity size={23}/>:<ScanLine size={25}/>}</div>
          <h1>{activeSystem?activeSystem.name:'The human body'}</h1>
          <p className="intro">{activeSystem?'Select a structure in the list to study its anatomy and function.':'Explore the full skeleton, follow nerves through the body, and trace the airways into the lungs.'}</p>
          {!activeSystem&&<div className="stats"><div><b>{systems.length-1}</b><small>Body systems</small></div><div><b>{entries.length}</b><small>Study topics</small></div></div>}
          {specimenButtons()}
          <h2 className="section-label">{activeSystem?'Structures and lessons':'Start exploring'}</h2>
          {topics.map(e=><Topic key={e.id} entry={e} onSelect={choose}/>)}
          {!activeSystem&&<div className="study-tip"><Crosshair size={17}/><span>Tap a structure in the 3D viewer to open its study notes.</span></div>}
        </>}
        </motion.div>
      </section>
    </main>
    <dialog ref={credits} className="credits-dialog" onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close();}}>
      <div><h2>Sources and model credits</h2><button aria-label="Close sources" onClick={()=>credits.current.close()}><X size={20}/></button></div>
      <p>Study notes are concise explanations of normal human anatomy and physiology. Atlas positions and procedural models are schematic. Sample cell models use an independent scale.</p>
      <a href={textbook+'1-2-structural-organization-of-the-human-body'} target="_blank" rel="noreferrer">OpenStax, Anatomy and Physiology 2e <ArrowRight size={14}/></a>
      {Object.values(assets).map(a=><a key={a.file} href={a.url} target="_blank" rel="noreferrer"><span>{a.label}<small>{a.author} · {a.license}</small></span><ArrowRight size={14}/></a>)}
    </dialog>
  </div>;
}

function Topic({entry,onSelect}) {
  const system=systems[entry.system];
  const Icon=icons[system.icon];
  return <button className="topic-row" onClick={()=>onSelect(entry.id)} style={{'--tone':system.color}}><span className="system-icon"><Icon size={16}/></span><span><b>{entry.name}</b><small>{system.name}</small></span><ChevronRight size={15} className="chevron"/></button>;
}
