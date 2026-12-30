"use client";
import { useState } from "react";
const MODES = [
{id:"drawing",number:"01",title:"畫圖傳聲筒",subtitle:"把文字畫成圖，再讓圖變回文字。",steps:["第一位玩家看到題目","用畫圖表達題目","下一位看圖猜文字","文字與圖像交替傳遞，最後揭曉"],icon:"✏️"},
{id:"whisper",number:"02",title:"口耳相傳",subtitle:"一句話經過每個人的耳朵，會變成什麼？",steps:["第一位玩家看到原始句子","悄悄傳給下一位玩家","每人只能聽取並傳遞一次","最後一位公開聽到的內容"],icon:"🤫"},
{id:"mixed",number:"03",title:"混合崩壞版",subtitle:"文字、畫圖、猜測輪流接力，訊息一路走樣。",steps:["從原始題目開始","依序切換文字描述、畫圖與猜測","每一棒只能根據上一棒留下的內容","最後對照原題與整條傳遞紀錄"],icon:"🌀"}
] as const;
export default function BrokenTelephonePage(){
const [selected,setSelected]=useState<(typeof MODES)[number]["id"]>("drawing");
const mode=MODES.find(item=>item.id===selected)!;
return <main className="page-shell">
<nav className="topbar"><a className="brand" href="/" aria-label="一起玩首頁"><span className="brand-mark">玩</span><span>一起玩</span></a><span className="topbar-note">GAME 04 / 10</span></nav>
<section className="hero" style={{minHeight:"auto",paddingBottom:30}}><div className="hero-copy"><p className="eyebrow">GAME 04 · BROKEN TELEPHONE</p><h1>崩壞傳聲筒</h1><p className="hero-description">一開始只是一句話，傳到最後可能已經面目全非。</p></div></section>
<section style={{width:"min(980px, calc(100% - 32px))",margin:"0 auto 72px",color:"var(--foreground, #f8f8f8)"}}>
<div style={panel}><div className="step-label">CHOOSE YOUR MODE</div><h2 style={{marginTop:8}}>選擇這一局的傳遞方式</h2><p style={{opacity:.72,lineHeight:1.7}}>三種玩法都收錄在同一款遊戲中，每一局選擇一種模式。</p>
<div className="broken-mode-grid">{MODES.map(item=><button key={item.id} onClick={()=>setSelected(item.id)} style={modeCard(selected===item.id)}><span style={{fontSize:30}}>{item.icon}</span><span style={{fontSize:12,letterSpacing:2,opacity:.6}}>MODE {item.number}</span><strong style={{fontSize:19}}>{item.title}</strong><span style={{fontSize:13,lineHeight:1.6,opacity:.72}}>{item.subtitle}</span><span style={{marginTop:5,fontSize:12}}>{selected===item.id?"✓ 已選擇":"選擇此模式"}</span></button>)}</div></div>
<div style={{...panel,marginTop:14}}><div className="step-label">HOW IT WORKS · {mode.number}</div><h2 style={{marginTop:8}}>{mode.title}</h2><p style={{opacity:.72}}>{mode.subtitle}</p><ol style={{paddingLeft:22,lineHeight:2.1,marginBottom:0}}>{mode.steps.map((step,index)=><li key={index}>{step}</li>)}</ol></div>
<div style={{...panel,marginTop:14,borderColor:"#e7b85b55"}}><div className="step-label">NEXT STEP</div><h2 style={{marginTop:8}}>玩法已收錄，細節待確認</h2><p style={{opacity:.78,lineHeight:1.8,marginBottom:0}}>目前已完成三種模式的選擇介面與玩法方向整理。多人房間、玩家順序、每回合操作、題庫、計時及結算規則仍需確認，避免直接替你決定遊戲規則。</p></div>
<a className="primary-link" href="/" style={{marginTop:18}}>返回遊戲選單 <span aria-hidden="true">↗</span></a></section>
<footer className="footer"><span>MAKE A MOMENT. MAKE A MEMORY.</span><span>一起玩 © 2026</span></footer></main>;
}
const panel:React.CSSProperties={background:"#ffffff0b",border:"1px solid #ffffff20",borderRadius:18,padding:22};
function modeCard(active:boolean):React.CSSProperties{return{display:"flex",flexDirection:"column",alignItems:"flex-start",gap:9,textAlign:"left",padding:18,borderRadius:15,minHeight:205,border:active?"2px solid #e7b85b":"1px solid #ffffff25",background:active?"#e7b85b18":"#ffffff08",color:"inherit",cursor:"pointer"};}
