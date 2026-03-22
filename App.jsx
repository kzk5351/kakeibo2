import { useState, useEffect, useCallback, useMemo, useRef } from "react";

// ===== STORAGE =====
const SK = { TX:"kfv3-tx", RULES:"kfv3-rules", CFG:"kfv3-cfg" };
async function sGet(k) { try { const r = await window.storage.get(k); return r ? JSON.parse(r.value) : null; } catch { return null; } }
async function sSet(k, v) { try { await window.storage.set(k, JSON.stringify(v)); } catch(e) { console.error(e); } }

// ===== DEFAULTS (overridden by user settings) =====
const DEFAULT_CFG = {
  startAge: 24,
  startFY: 2026, // FY when age=startAge
  monthlyNet: [240000,250000,265000,280000,300000,330000,380000,380000,340000,350000],
  bonusNet: [300000,500000,600000,700000,850000,1000000,1500000,1500000,1000000,1100000],
  nisaInput: [2926000,1846000,2126000,2406000,2796000,2940000,2960000,0,0,0],
  totalAssets: [4736000,7071040,9777033,12868769,16471628,20360004,25501265,30802273,34536965,38541192],
  cashEnd: [1000000,1000000,1000000,1000000,1000000,1000000,2080000,6120000,8546000,11192000],
  fixed: [
    { name:"寮", amount:10000 },
    { name:"ahamo", amount:3000 },
    { name:"ジム", amount:8000 },
    { name:"AI関連", amount:8000 },
    { name:"Amazonプライム", amount:500 },
    { name:"DC拠出", amount:20000 },
    { name:"持株会", amount:10000 },
  ],
  variableBudget: 120000,
  reserveAnnual: 500000,
};

// ===== CATEGORIES =====
const CATS = [
  { id:"food", name:"食費", icon:"🍜", color:"#E8590C" },
  { id:"social", name:"交際", icon:"🍻", color:"#D6A01E" },
  { id:"transport", name:"移動", icon:"🚃", color:"#0EA5E9" },
  { id:"shopping", name:"買物", icon:"🛍", color:"#A855F7" },
  { id:"selfinvest", name:"自己投資", icon:"📚", color:"#2563EB" },
  { id:"fun", name:"娯楽", icon:"🎵", color:"#EC4899" },
  { id:"travel", name:"旅行", icon:"✈️", color:"#6366F1" },
  { id:"other", name:"その他", icon:"📦", color:"#71717A" },
];
const CAT_MAP = Object.fromEntries(CATS.map(c=>[c.id,c]));

const DEFAULT_RULES = {
  "コンビニ":"food","セブン":"food","ファミマ":"food","ローソン":"food","スーパー":"food",
  "マルエツ":"food","イオン":"food","弁当":"food","ランチ":"food","カフェ":"food",
  "スタバ":"food","マック":"food","吉野家":"food","松屋":"food","すき家":"food",
  "ラーメン":"food","寿司":"food","焼肉":"food","レストラン":"food","丸亀":"food",
  "居酒屋":"social","飲み":"social","bar":"social","パーティ":"social","プレゼント":"social",
  "jr":"transport","suica":"transport","pasmo":"transport","電車":"transport",
  "バス":"transport","タクシー":"transport","uber":"transport","新幹線":"transport",
  "amazon":"shopping","楽天":"shopping","ユニクロ":"shopping","無印":"shopping",
  "ヨドバシ":"shopping","apple":"shopping",
  "netflix":"fun","spotify":"fun","映画":"fun","ゲーム":"fun","カラオケ":"fun",
  "ライブ":"fun","フェス":"fun","dj":"fun",
  "本":"selfinvest","udemy":"selfinvest","kindle":"selfinvest","セミナー":"selfinvest",
  "資格":"selfinvest","英語":"selfinvest",
  "ホテル":"travel","旅行":"travel","航空":"travel","booking":"travel","airbnb":"travel",
};

function classify(desc, learned) {
  const d = desc.toLowerCase();
  for (const [k,v] of Object.entries(learned)) { if (d.includes(k.toLowerCase())) return v; }
  for (const [k,v] of Object.entries(DEFAULT_RULES)) { if (d.includes(k)) return v; }
  return "other";
}

// ===== HELPERS =====
const fmt = n => { if(n==null)return"¥0"; const a=Math.abs(Math.round(n)); return (n<0?"-¥":"¥")+a.toLocaleString(); };
const fmtK = n => n>=10000?`${(n/10000).toFixed(1)}万`:fmt(n);
const td = () => new Date().toISOString().slice(0,10);
const mk = d => d.slice(0,7);
const dim = (y,m) => new Date(y,m,0).getDate();

function getYI(cfg) {
  const now = new Date();
  const fy = now.getMonth()>=3 ? now.getFullYear() : now.getFullYear()-1;
  return Math.max(0, Math.min(9, fy - cfg.startFY));
}

// ===== APP =====
export default function App() {
  const [tx, setTx] = useState([]);
  const [rules, setRules] = useState({});
  const [cfg, setCfg] = useState(DEFAULT_CFG);
  const [tab, setTab] = useState("home");
  const [showInput, setShowInput] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [ready, setReady] = useState(false);
  const [selMonth, setSelMonth] = useState(mk(td()));

  useEffect(() => {
    Promise.all([sGet(SK.TX),sGet(SK.RULES),sGet(SK.CFG)]).then(([t,r,c]) => {
      if(t) setTx(t);
      if(r) setRules(r);
      if(c) setCfg({...DEFAULT_CFG,...c});
      setReady(true);
    });
  }, []);

  useEffect(() => { if(ready) sSet(SK.TX, tx); }, [tx,ready]);
  useEffect(() => { if(ready) sSet(SK.RULES, rules); }, [rules,ready]);
  useEffect(() => { if(ready) sSet(SK.CFG, cfg); }, [cfg,ready]);

  const addTx = useCallback(items => {
    setTx(p => [...p, ...items.map(i => ({...i, id: Date.now().toString()+Math.random().toString(36).slice(2,6)}))]);
    setShowInput(false);
  }, []);
  const deleteTx = useCallback(id => setTx(p => p.filter(t => t.id!==id)), []);
  const updateTxCat = useCallback((id, newCat, merchant) => {
    setTx(p => p.map(t => t.id===id ? {...t, category:newCat} : t));
    if(merchant) setRules(p => ({...p, [merchant.toLowerCase()]:newCat}));
  }, []);
  const confirmTx = useCallback(id => setTx(p => p.map(t => t.id===id ? {...t,confirmed:true} : t)), []);
  const confirmAll = useCallback(() => setTx(p => p.map(t => t.source==="auto"&&!t.confirmed ? {...t,confirmed:true} : t)), []);

  // Derived
  const yi = getYI(cfg);
  const fixedTotal = cfg.fixed.reduce((a,f) => a+f.amount, 0);
  const monthlyBudget = cfg.variableBudget + Math.round(cfg.reserveAnnual/12);
  const monthTx = useMemo(() => tx.filter(t => mk(t.date)===selMonth), [tx,selMonth]);
  const monthSpent = useMemo(() => monthTx.reduce((a,t) => a+t.amount, 0), [monthTx]);
  const remaining = monthlyBudget - monthSpent;

  const now = new Date();
  const daysInMonth = dim(now.getFullYear(), now.getMonth()+1);
  const dom = now.getDate();
  const daysLeft = daysInMonth - dom + 1;
  const dailyBudget = Math.max(0, remaining / daysLeft);
  const todayTx = useMemo(() => tx.filter(t => t.date===td()), [tx]);
  const todaySpent = todayTx.reduce((a,t) => a+t.amount, 0);
  const todayLeft = Math.max(0, dailyBudget - todaySpent);
  const unconfirmed = useMemo(() => tx.filter(t => t.source==="auto"&&!t.confirmed), [tx]);
  const pace = monthSpent / Math.max(1, (monthlyBudget/daysInMonth)*dom);

  const ctx = { tx,cfg,rules,yi,fixedTotal,monthlyBudget,monthTx,monthSpent,remaining,dailyBudget,todayLeft,todaySpent,daysLeft,daysInMonth,dom,pace,unconfirmed,selMonth,setSelMonth,setTab,setShowInput,setShowSettings,addTx,deleteTx,updateTxCat,confirmTx,confirmAll };

  if(!ready) return <div style={{...S.root,display:"flex",alignItems:"center",justifyContent:"center",height:"100vh"}}><span style={{color:"#555",fontSize:12}}>読み込み中</span></div>;

  return (
    <div style={S.root}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300;9..40,500;9..40,700&family=DM+Mono:wght@400;500&family=Noto+Sans+JP:wght@400;700&display=swap" rel="stylesheet"/>
      <div style={S.content}>
        {tab==="home" && <Home {...ctx} />}
        {tab==="history" && <History {...ctx} />}
        {tab==="plan" && <PlanTab {...ctx} />}
      </div>
      {showInput && <InputModal addTx={addTx} onClose={()=>setShowInput(false)} rules={rules} />}
      {showSettings && <SettingsModal cfg={cfg} setCfg={setCfg} onClose={()=>setShowSettings(false)} />}
      <nav style={S.nav}>
        <NavBtn icon="⬡" label="ホーム" active={tab==="home"} onClick={()=>setTab("home")} />
        <NavBtn icon="☰" label="明細" active={tab==="history"} onClick={()=>setTab("history")} badge={unconfirmed.length||null} />
        <div style={{position:"relative",marginTop:-20}}>
          <button onClick={()=>setShowInput(true)} style={S.addBtn} aria-label="追加">＋</button>
        </div>
        <NavBtn icon="◇" label="計画" active={tab==="plan"} onClick={()=>setTab("plan")} />
        <NavBtn icon="⚙" label="設定" active={false} onClick={()=>setShowSettings(true)} />
      </nav>
    </div>
  );
}

// ===== SETTINGS MODAL =====
function SettingsModal({ cfg, setCfg, onClose }) {
  const [local, setLocal] = useState(JSON.parse(JSON.stringify(cfg)));
  const [section, setSection] = useState("fixed"); // fixed | income | budget | plan

  const updateFixed = (idx, field, val) => {
    const nf = [...local.fixed];
    nf[idx] = {...nf[idx], [field]: field==="amount" ? parseInt(val)||0 : val};
    setLocal({...local, fixed: nf});
  };
  const addFixed = () => setLocal({...local, fixed:[...local.fixed, {name:"", amount:0}]});
  const removeFixed = idx => setLocal({...local, fixed: local.fixed.filter((_,i) => i!==idx)});

  const updateArr = (key, idx, val) => {
    const a = [...local[key]];
    a[idx] = parseInt(val)||0;
    setLocal({...local, [key]: a});
  };

  const save = () => { setCfg(local); onClose(); };

  const yi = getYI(local);

  return (
    <div style={S.modalOverlay} onClick={onClose}>
      <div style={S.modalSheet} onClick={e=>e.stopPropagation()}>
        <div style={{display:"flex",justifyContent:"center",padding:"8px 0"}}><div style={{width:36,height:4,borderRadius:2,background:"#333"}} /></div>

        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
          <div style={{fontSize:16,fontWeight:700,color:"#F0F0F0"}}>設定</div>
          <button onClick={onClose} style={{background:"none",border:"none",color:"#666",fontSize:18,cursor:"pointer"}}>✕</button>
        </div>

        {/* Section tabs */}
        <div style={{display:"flex",gap:4,marginBottom:14,overflowX:"auto"}}>
          {[{id:"fixed",label:"固定費"},{id:"budget",label:"予算"},{id:"income",label:"年収カーブ"},{id:"plan",label:"投資計画"}].map(s=>(
            <Chip key={s.id} label={s.label} active={section===s.id} onClick={()=>setSection(s.id)} />
          ))}
        </div>

        {/* ===== Fixed costs ===== */}
        {section==="fixed" && (
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            <div style={{fontSize:11,color:"#888",marginBottom:4}}>毎月自動で引かれる固定費。追加・削除・金額変更が可能。</div>
            {local.fixed.map((f,i) => (
              <div key={i} style={{display:"flex",gap:6,alignItems:"center"}}>
                <input value={f.name} onChange={e=>updateFixed(i,"name",e.target.value)} placeholder="項目名" style={{...S.sInput, flex:1}} />
                <div style={{position:"relative",display:"flex",alignItems:"center"}}>
                  <span style={{position:"absolute",left:8,color:"#555",fontSize:12,pointerEvents:"none"}}>¥</span>
                  <input type="number" value={f.amount||""} onChange={e=>updateFixed(i,"amount",e.target.value)} style={{...S.sInput, width:90, paddingLeft:20, textAlign:"right", fontFamily:"'DM Mono'"}} />
                </div>
                <button onClick={()=>removeFixed(i)} style={{background:"none",border:"none",color:"#FF6B6B",cursor:"pointer",fontSize:14,padding:"0 4px",flexShrink:0}}>×</button>
              </div>
            ))}
            <button onClick={addFixed} style={{...S.ghostBtn,alignSelf:"flex-start"}}>＋ 項目を追加</button>
            <div style={{fontSize:11,color:"#4ADE80",marginTop:4,fontFamily:"'DM Mono'"}}>
              合計: {fmt(local.fixed.reduce((a,f)=>a+f.amount,0))}/月
            </div>
          </div>
        )}

        {/* ===== Budget ===== */}
        {section==="budget" && (
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            <div style={{fontSize:11,color:"#888"}}>月の変動費予算と年間予備費を設定。</div>
            <SettingsRow label="変動費予算（食費・交際費等）" value={local.variableBudget} onChange={v=>setLocal({...local,variableBudget:parseInt(v)||0})} unit="/月" />
            <SettingsRow label="予備費（引越し・冠婚葬祭等）" value={local.reserveAnnual} onChange={v=>setLocal({...local,reserveAnnual:parseInt(v)||0})} unit="/年" />
            <div style={{background:"#0A0A0A",borderRadius:8,padding:12,marginTop:4}}>
              <div style={{fontSize:10,color:"#777"}}>月間使える予算（変動費＋予備費月割）</div>
              <div style={{fontSize:20,fontFamily:"'DM Mono'",fontWeight:700,color:"#F0F0F0",marginTop:2}}>
                {fmt(local.variableBudget + Math.round(local.reserveAnnual/12))}
              </div>
            </div>
            <SettingsRow label="開始年齢" value={local.startAge} onChange={v=>setLocal({...local,startAge:parseInt(v)||24})} unit="歳" />
            <SettingsRow label="開始年度（FY）" value={local.startFY} onChange={v=>setLocal({...local,startFY:parseInt(v)||2026})} unit="" />
          </div>
        )}

        {/* ===== Income curve ===== */}
        {section==="income" && (
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            <div style={{fontSize:11,color:"#888",marginBottom:4}}>年次ごとの月手取りとボーナス手取り。</div>
            <div style={{display:"flex",gap:4,padding:"4px 0",borderBottom:"1px solid #1A1A1A"}}>
              <span style={{width:32,fontSize:9,color:"#666",textAlign:"center"}}>年目</span>
              <span style={{width:32,fontSize:9,color:"#666",textAlign:"center"}}>年齢</span>
              <span style={{flex:1,fontSize:9,color:"#666"}}>月手取り</span>
              <span style={{flex:1,fontSize:9,color:"#666"}}>ボーナス</span>
            </div>
            {local.monthlyNet.map((mn, i) => (
              <div key={i} style={{display:"flex",gap:4,alignItems:"center",opacity:i===yi?1:0.6}}>
                <span style={{width:32,fontSize:10,color:"#777",textAlign:"center",fontFamily:"'DM Mono'"}}>{i+1}</span>
                <span style={{width:32,fontSize:10,color:"#777",textAlign:"center",fontFamily:"'DM Mono'"}}>{local.startAge+i}</span>
                <input type="number" value={mn||""} onChange={e=>updateArr("monthlyNet",i,e.target.value)} style={{...S.sInput,flex:1,fontFamily:"'DM Mono'",fontSize:11}} />
                <input type="number" value={local.bonusNet[i]||""} onChange={e=>updateArr("bonusNet",i,e.target.value)} style={{...S.sInput,flex:1,fontFamily:"'DM Mono'",fontSize:11}} />
              </div>
            ))}
          </div>
        )}

        {/* ===== Plan ===== */}
        {section==="plan" && (
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            <div style={{fontSize:11,color:"#888",marginBottom:4}}>年次ごとのNISA投入額・目標総資産・年末現金。</div>
            <div style={{display:"flex",gap:4,padding:"4px 0",borderBottom:"1px solid #1A1A1A"}}>
              <span style={{width:32,fontSize:9,color:"#666",textAlign:"center"}}>年齢</span>
              <span style={{flex:1,fontSize:9,color:"#666"}}>NISA投入</span>
              <span style={{flex:1,fontSize:9,color:"#666"}}>総資産目標</span>
              <span style={{flex:1,fontSize:9,color:"#666"}}>年末現金</span>
            </div>
            {local.nisaInput.map((ni, i) => (
              <div key={i} style={{display:"flex",gap:4,alignItems:"center",opacity:i===yi?1:0.6}}>
                <span style={{width:32,fontSize:10,color:"#777",textAlign:"center",fontFamily:"'DM Mono'"}}>{local.startAge+i}</span>
                <input type="number" value={ni||""} onChange={e=>updateArr("nisaInput",i,e.target.value)} style={{...S.sInput,flex:1,fontFamily:"'DM Mono'",fontSize:11}} />
                <input type="number" value={local.totalAssets[i]||""} onChange={e=>updateArr("totalAssets",i,e.target.value)} style={{...S.sInput,flex:1,fontFamily:"'DM Mono'",fontSize:11}} />
                <input type="number" value={local.cashEnd[i]||""} onChange={e=>updateArr("cashEnd",i,e.target.value)} style={{...S.sInput,flex:1,fontFamily:"'DM Mono'",fontSize:11}} />
              </div>
            ))}
          </div>
        )}

        {/* Save */}
        <button onClick={save} style={{...S.primaryBtn, marginTop:16}}>保存する</button>
      </div>
    </div>
  );
}

function SettingsRow({ label, value, onChange, unit }) {
  return (
    <div>
      <div style={{fontSize:11,color:"#999",marginBottom:4}}>{label}</div>
      <div style={{display:"flex",alignItems:"center",gap:6}}>
        <input type="number" value={value||""} onChange={e=>onChange(e.target.value)} style={{...S.sInput, flex:1, fontFamily:"'DM Mono'", fontSize:14}} />
        {unit && <span style={{fontSize:11,color:"#666",flexShrink:0}}>{unit}</span>}
      </div>
    </div>
  );
}

// ===== HOME =====
function Home({ cfg,monthlyBudget,remaining,dailyBudget,todayLeft,todaySpent,monthSpent,pace,daysLeft,daysInMonth,dom,unconfirmed,selMonth,setSelMonth,setTab,setShowInput,monthTx,yi }) {
  const pct = Math.min(100, (monthSpent/monthlyBudget)*100);
  const paceOk = pace <= 1.05;
  const catSums = {};
  CATS.forEach(c => { catSums[c.id]=0; });
  monthTx.forEach(t => { catSums[t.category]=(catSums[t.category]||0)+t.amount; });

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14,paddingBottom:80}}>
      <MonthNav sel={selMonth} set={setSelMonth} />

      {/* Hero */}
      <div style={S.heroCard}>
        <div style={{fontSize:11,color:"#999",letterSpacing:"0.06em",fontWeight:500}}>今月あと使える</div>
        <div style={{fontSize:42,fontWeight:700,fontFamily:"'DM Mono'",letterSpacing:"-0.04em",color:remaining>=0?"#F0F0F0":"#FF6B6B",lineHeight:1.1,marginTop:4}}>{fmt(remaining)}</div>
        <div style={{display:"flex",alignItems:"center",gap:6,marginTop:8}}>
          <div style={{flex:1,height:3,borderRadius:2,background:"#2A2A2A",overflow:"hidden"}}>
            <div style={{height:"100%",borderRadius:2,transition:"width 0.6s cubic-bezier(.16,1,.3,1)",width:`${pct}%`,background:pct>90?"#FF6B6B":pct>70?"#FFAA4C":"#4ADE80"}} />
          </div>
          <span style={{fontSize:10,color:"#666",fontFamily:"'DM Mono'",minWidth:36,textAlign:"right"}}>{Math.round(pct)}%</span>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",marginTop:10,fontSize:10,color:"#777"}}>
          <span>残り{daysLeft}日</span>
          <span style={{color:paceOk?"#4ADE80":"#FF6B6B"}}>{paceOk?"● ペースOK":"● 使いすぎ"}</span>
        </div>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
        <div style={S.metricCard}>
          <div style={{fontSize:10,color:"#888"}}>今日あと</div>
          <div style={{fontSize:22,fontWeight:700,fontFamily:"'DM Mono'",color:todayLeft>0?"#F0F0F0":"#FF6B6B",letterSpacing:"-0.03em",marginTop:2}}>{fmt(todayLeft)}</div>
          <div style={{fontSize:10,color:"#555",marginTop:2}}>使った {fmt(todaySpent)}</div>
        </div>
        <button onClick={()=>setShowInput(true)} style={{...S.metricCard,cursor:"pointer",border:"1px dashed #333",background:"transparent",textAlign:"center",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
          <div style={{fontSize:22,marginBottom:2}}>＋</div>
          <div style={{fontSize:10,color:"#888"}}>支出を追加</div>
        </button>
      </div>

      {unconfirmed.length > 0 && (
        <button onClick={()=>setTab("history")} style={S.alertCard}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontSize:18}}>💳</span>
            <div>
              <div style={{fontSize:12,color:"#F0F0F0",fontWeight:600}}>未確認の明細が{unconfirmed.length}件</div>
              <div style={{fontSize:10,color:"#999"}}>タップして確認</div>
            </div>
          </div>
          <span style={{fontSize:14,color:"#555"}}>→</span>
        </button>
      )}

      {monthTx.length > 0 && (
        <div style={S.card}>
          <div style={{fontSize:11,color:"#777",marginBottom:10}}>今月の内訳</div>
          <div style={{display:"flex",gap:3,height:6,borderRadius:3,overflow:"hidden",marginBottom:8}}>
            {CATS.filter(c=>catSums[c.id]>0).sort((a,b)=>catSums[b.id]-catSums[a.id]).map(c=>(
              <div key={c.id} style={{flex:catSums[c.id],background:c.color,minWidth:2,transition:"flex 0.4s"}} />
            ))}
          </div>
          <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
            {CATS.filter(c=>catSums[c.id]>0).sort((a,b)=>catSums[b.id]-catSums[a.id]).map(c=>(
              <div key={c.id} style={{display:"flex",alignItems:"center",gap:4}}>
                <div style={{width:8,height:8,borderRadius:2,background:c.color,flexShrink:0}} />
                <span style={{fontSize:10,color:"#999"}}>{c.name}</span>
                <span style={{fontSize:10,fontFamily:"'DM Mono'",color:"#BBB"}}>{fmt(catSums[c.id])}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {monthTx.length > 0 && (
        <div style={S.card}>
          <div style={{fontSize:11,color:"#777",marginBottom:8}}>最近</div>
          {monthTx.slice(-3).reverse().map(t => <TxRow key={t.id} tx={t} compact />)}
        </div>
      )}
    </div>
  );
}

// ===== HISTORY =====
function History({ monthTx,selMonth,setSelMonth,deleteTx,updateTxCat,unconfirmed,confirmTx,confirmAll }) {
  const [filter, setFilter] = useState("all");
  const filtered = filter==="unconfirmed" ? monthTx.filter(t=>t.source==="auto"&&!t.confirmed) : monthTx;
  const sorted = [...filtered].sort((a,b) => b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  const groups = {};
  sorted.forEach(t => { if(!groups[t.date])groups[t.date]=[]; groups[t.date].push(t); });

  return (
    <div style={{display:"flex",flexDirection:"column",gap:12,paddingBottom:80}}>
      <MonthNav sel={selMonth} set={setSelMonth} />
      <div style={{display:"flex",gap:6}}>
        <Chip label="すべて" active={filter==="all"} onClick={()=>setFilter("all")} count={monthTx.length} />
        <Chip label="未確認" active={filter==="unconfirmed"} onClick={()=>setFilter("unconfirmed")} count={unconfirmed.filter(t=>mk(t.date)===selMonth).length} accent />
        {filter==="unconfirmed"&&unconfirmed.length>0 && <button onClick={confirmAll} style={{marginLeft:"auto",background:"none",border:"1px solid #333",borderRadius:16,padding:"4px 12px",color:"#4ADE80",fontSize:10,cursor:"pointer",fontFamily:"'DM Sans'"}}>全件OK</button>}
      </div>
      {Object.entries(groups).map(([date,txs])=>(
        <div key={date}>
          <div style={{fontSize:10,color:"#666",padding:"8px 0 4px",fontFamily:"'DM Mono'"}}>{date.slice(5).replace("-","/")}</div>
          {txs.map(t=><TxRow key={t.id} tx={t} onDelete={()=>deleteTx(t.id)} onCatChange={nc=>updateTxCat(t.id,nc,t.merchant||t.description)} onConfirm={t.source==="auto"&&!t.confirmed?()=>confirmTx(t.id):null} />)}
        </div>
      ))}
      {sorted.length===0 && <div style={{textAlign:"center",padding:40,color:"#555",fontSize:12}}>データなし</div>}
    </div>
  );
}

function TxRow({ tx, compact, onDelete, onCatChange, onConfirm }) {
  const [open, setOpen] = useState(false);
  const cat = CAT_MAP[tx.category]||CAT_MAP.other;
  return (
    <div style={{display:"flex",alignItems:"center",gap:10,padding:"10px 0",borderBottom:"1px solid #1A1A1A",cursor:compact?"default":"pointer",opacity:tx.source==="auto"&&!tx.confirmed?0.7:1,position:"relative"}} onClick={()=>!compact&&setOpen(!open)}>
      <div style={{width:32,height:32,borderRadius:8,background:cat.color+"18",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0}}>{cat.icon}</div>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:12,color:"#E0E0E0",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{tx.description}</div>
        <div style={{fontSize:10,color:"#666",display:"flex",gap:6,alignItems:"center"}}>
          <span>{cat.name}</span>
          {tx.source==="auto"&&!tx.confirmed&&<span style={{color:"#FFAA4C"}}>未確認</span>}
          {tx.source==="auto"&&<span>💳</span>}
        </div>
      </div>
      <div style={{fontSize:13,fontFamily:"'DM Mono'",fontWeight:500,color:"#F0F0F0",flexShrink:0}}>{fmt(tx.amount)}</div>
      {onConfirm && <button onClick={e=>{e.stopPropagation();onConfirm();}} style={{background:"none",border:"1px solid #333",borderRadius:6,padding:"3px 8px",color:"#4ADE80",fontSize:10,cursor:"pointer",flexShrink:0}}>OK</button>}
      {open&&!compact&&(
        <div style={{position:"absolute",right:0,top:42,display:"flex",gap:4,zIndex:10,background:"#111",padding:4,borderRadius:8,border:"1px solid #222"}} onClick={e=>e.stopPropagation()}>
          {onCatChange&&<select value={tx.category} onChange={e=>{onCatChange(e.target.value);setOpen(false);}} style={{background:"#1A1A1A",border:"1px solid #333",borderRadius:6,color:"#CCC",fontSize:10,padding:"4px"}}>{CATS.map(c=><option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select>}
          {onDelete&&<button onClick={()=>{onDelete();setOpen(false);}} style={{background:"none",border:"1px solid #442",borderRadius:6,padding:"4px 8px",color:"#FF6B6B",fontSize:12,cursor:"pointer"}}>削除</button>}
        </div>
      )}
    </div>
  );
}

// ===== PLAN TAB =====
function PlanTab({ cfg,yi,monthSpent,monthlyBudget }) {
  const age = cfg.startAge + yi;
  const phase = age<=28?1:age<=31?2:3;
  const pn = {1:"Phase 1: 土台形成",2:"Phase 2: 起業準備",3:"Phase 3: 起業→EXIT"};
  const ps = {1:"NISA満額+起業資金の基盤",2:"現金2,000万。人脈構築。",3:"年利益1,000万→EXIT"};
  const nisaCum = cfg.nisaInput.slice(0,yi+1).reduce((a,b)=>a+b,0);
  const nisaPct = (nisaCum/18000000)*100;
  const mv = monthlyBudget - monthSpent;
  const ai = mv * 12;
  const ni = ai * 1.48;
  const fixedTotal = cfg.fixed.reduce((a,f)=>a+f.amount,0);

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14,paddingBottom:80}}>
      <div style={S.card}>
        <div style={{fontSize:10,color:"#888"}}>現在</div>
        <div style={{fontSize:18,fontWeight:700,color:"#F0F0F0",marginTop:2}}>{pn[phase]}</div>
        <div style={{fontSize:11,color:"#777",marginTop:2}}>{ps[phase]}</div>
      </div>

      <div style={S.card}>
        <div style={{fontSize:11,color:"#777",marginBottom:10}}>今年（{age}歳）の目標</div>
        <TLine label="NISA投入" value={cfg.nisaInput[yi]} color="#4ADE80" />
        <TLine label="年末現金" value={cfg.cashEnd[yi]} color="#60A5FA" />
        <TLine label="総資産" value={cfg.totalAssets[yi]} color="#C084FC" />
        <TLine label="手取り年収" value={cfg.monthlyNet[yi]*12+cfg.bonusNet[yi]} color="#FFAA4C" />
      </div>

      <div style={{...S.card,background:mv>=0?"#0A1A0A":"#1A0A0A",border:mv>=0?"1px solid #1A3A1A":"1px solid #3A1A1A"}}>
        <div style={{fontSize:11,color:"#888",marginBottom:4}}>投資計画との差分</div>
        <div style={{fontSize:12,color:"#CCC",lineHeight:1.8}}>
          {mv>=0?<>今月 <b style={{color:"#4ADE80"}}>{fmt(mv)}</b> の余裕。NISA追加投入で10年後 <b style={{color:"#4ADE80"}}>{fmt(Math.abs(ni))}</b> に。</>:<>今月 <b style={{color:"#FF6B6B"}}>{fmt(Math.abs(mv))}</b> 超過。年 <b style={{color:"#FF6B6B"}}>{fmt(Math.abs(ai))}</b> NISA減。</>}
        </div>
      </div>

      <div style={S.card}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
          <div style={{fontSize:11,color:"#777"}}>NISA生涯枠</div>
          <div style={{fontSize:10,fontFamily:"'DM Mono'",color:"#888"}}>{Math.round(nisaPct)}%</div>
        </div>
        <div style={{fontSize:22,fontWeight:700,fontFamily:"'DM Mono'",color:"#F0F0F0",letterSpacing:"-0.03em",margin:"4px 0"}}>{fmtK(nisaCum)} <span style={{fontSize:13,color:"#666",fontWeight:400}}>/ 1,800万</span></div>
        <div style={{height:6,borderRadius:3,background:"#1A1A1A",overflow:"hidden"}}><div style={{height:"100%",borderRadius:3,background:"linear-gradient(90deg,#4ADE80,#2563EB)",width:`${nisaPct}%`,transition:"width 0.5s"}} /></div>
        <div style={{fontSize:10,color:"#666",marginTop:4}}>{yi<7?`あと${7-yi}年で完了`:"✅ 完了"}</div>
      </div>

      <div style={S.card}>
        <div style={{fontSize:11,color:"#777",marginBottom:8}}>10年ロードマップ</div>
        {cfg.totalAssets.map((a,i)=>{
          const isNow=i===yi;
          const p=cfg.startAge+i<=28?1:cfg.startAge+i<=31?2:3;
          const pc={1:"#4ADE80",2:"#60A5FA",3:"#EC4899"};
          return(<div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"5px 0",opacity:i<yi?0.4:1}}>
            <div style={{width:6,height:6,borderRadius:3,background:isNow?pc[p]:"#333",flexShrink:0}} />
            <span style={{fontSize:10,color:"#777",width:28,fontFamily:"'DM Mono'"}}>{cfg.startAge+i}</span>
            <div style={{flex:1,height:3,borderRadius:2,background:"#1A1A1A",overflow:"hidden"}}><div style={{height:"100%",background:pc[p],width:`${(a/cfg.totalAssets[9])*100}%`,borderRadius:2}} /></div>
            <span style={{fontSize:10,fontFamily:"'DM Mono'",color:isNow?"#F0F0F0":"#666",fontWeight:isNow?700:400,minWidth:44,textAlign:"right"}}>{fmtK(a)}</span>
          </div>);
        })}
      </div>

      <div style={S.card}>
        <div style={{fontSize:11,color:"#777",marginBottom:6}}>固定費（月 {fmt(fixedTotal)}）</div>
        {cfg.fixed.map((f,i)=>(<div key={i} style={{display:"flex",justifyContent:"space-between",padding:"3px 0"}}><span style={{fontSize:11,color:"#999"}}>{f.name}</span><span style={{fontSize:11,fontFamily:"'DM Mono'",color:"#777"}}>{fmt(f.amount)}</span></div>))}
      </div>
    </div>
  );
}

function TLine({label,value,color}) {
  return <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"6px 0",borderBottom:"1px solid #1A1A1A"}}><span style={{fontSize:12,color:"#999"}}>{label}</span><span style={{fontSize:14,fontFamily:"'DM Mono'",fontWeight:600,color}}>{value>0?fmtK(value):"—"}</span></div>;
}

// ===== INPUT MODAL =====
function InputModal({ addTx, onClose, rules }) {
  const [mode, setMode] = useState("manual");
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");
  const [cat, setCat] = useState("food");
  const [date, setDate] = useState(td());
  const [paste, setPaste] = useState("");
  const [parsed, setParsed] = useState([]);
  const ref = useRef(null);
  useEffect(()=>{if(mode==="manual"&&ref.current)ref.current.focus();},[mode]);

  const submit = () => {
    if(!amount||!desc) return;
    addTx([{amount:parseInt(amount),description:desc,category:cat,date,source:"manual",confirmed:true,merchant:desc}]);
  };

  const parse = () => {
    const items = [];
    paste.split("\n").filter(l=>l.trim()).forEach(line => {
      const pats = [/(\d{1,2})[\/\-](\d{1,2})\s+(.+?)\s+[¥￥]?([\d,]+)/, /[¥￥]?([\d,]+)円?\s+(.+?)$/, /(.+?)\s+[¥￥]?([\d,]+)円?\s*$/];
      for (const p of pats) {
        const m = line.match(p);
        if(m) {
          if(m.length===5) { items.push({date:`${new Date().getFullYear()}-${m[1].padStart(2,"0")}-${m[2].padStart(2,"0")}`,description:m[3].trim(),amount:parseInt(m[4].replace(/,/g,"")),category:classify(m[3],rules),source:"auto",confirmed:false,merchant:m[3].trim()}); }
          else if(m.length===3) { const isA=/^\d/.test(m[1].replace(/,/g,"")); const nm=isA?m[2].trim():m[1].trim(); const am=isA?m[1]:m[2]; items.push({date:td(),description:nm,amount:parseInt(am.replace(/,/g,"")),category:classify(nm,rules),source:"auto",confirmed:false,merchant:nm}); }
          break;
        }
      }
    });
    setParsed(items);
  };

  return (
    <div style={S.modalOverlay} onClick={onClose}>
      <div style={S.modalSheet} onClick={e=>e.stopPropagation()}>
        <div style={{display:"flex",justifyContent:"center",padding:"8px 0"}}><div style={{width:36,height:4,borderRadius:2,background:"#333"}} /></div>
        <div style={{display:"flex",gap:6,marginBottom:12}}><Chip label="✏️ 手入力" active={mode==="manual"} onClick={()=>setMode("manual")} /><Chip label="💳 貼り付け" active={mode==="paste"} onClick={()=>setMode("paste")} /></div>

        {mode==="manual"?(
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            <input ref={ref} type="number" inputMode="numeric" placeholder="0" value={amount} onChange={e=>setAmount(e.target.value)} onKeyDown={e=>e.key==="Enter"&&submit()} style={S.amtInput} />
            <input placeholder="どこで？" value={desc} onChange={e=>{setDesc(e.target.value);setCat(classify(e.target.value,rules));}} style={S.textInput} />
            <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
              {CATS.map(c=>(<button key={c.id} onClick={()=>setCat(c.id)} style={{padding:"5px 10px",borderRadius:14,border:"none",cursor:"pointer",fontSize:11,fontFamily:"'DM Sans'",background:cat===c.id?c.color+"22":"#1A1A1A",color:cat===c.id?c.color:"#777",outline:cat===c.id?`1.5px solid ${c.color}55`:"none"}}>{c.icon} {c.name}</button>))}
            </div>
            <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={{...S.textInput,fontSize:12}} />
            <button onClick={submit} disabled={!amount||!desc} style={{...S.primaryBtn,opacity:(!amount||!desc)?0.4:1}}>追加</button>
          </div>
        ):(
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            <div style={{fontSize:11,color:"#888",lineHeight:1.5}}>クレカの利用通知メール or 明細を貼り付け。自動分類します。</div>
            <textarea value={paste} onChange={e=>setPaste(e.target.value)} placeholder={"3/15 スタバ新宿 ¥550\n3/16 Amazon ¥2,400"} rows={5} style={S.textarea} />
            <button onClick={parse} disabled={!paste.trim()} style={{...S.primaryBtn,background:"#2563EB",opacity:!paste.trim()?0.4:1}}>解析</button>
            {parsed.length>0&&(<div>
              <div style={{fontSize:11,color:"#4ADE80",margin:"4px 0"}}>{parsed.length}件検出</div>
              {parsed.map((p,i)=>{const c=CAT_MAP[p.category]||CAT_MAP.other;return(
                <div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0",borderBottom:"1px solid #1A1A1A"}}>
                  <span style={{fontSize:14}}>{c.icon}</span>
                  <div style={{flex:1,fontSize:11,color:"#CCC",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.description}</div>
                  <span style={{fontSize:11,fontFamily:"'DM Mono'",color:"#F0F0F0"}}>{fmt(p.amount)}</span>
                  <select value={p.category} onChange={e=>{const np=[...parsed];np[i]={...np[i],category:e.target.value};setParsed(np);}} style={{background:"#1A1A1A",border:"1px solid #2A2A2A",borderRadius:6,color:"#999",fontSize:10,padding:"2px"}}>{CATS.map(c2=><option key={c2.id} value={c2.id}>{c2.icon}{c2.name}</option>)}</select>
                </div>
              );})}
              <button onClick={()=>{addTx(parsed);setParsed([]);setPaste("");}} style={{...S.primaryBtn,background:"#4ADE80",color:"#000",marginTop:8}}>{parsed.length}件を追加</button>
            </div>)}
          </div>
        )}
      </div>
    </div>
  );
}

// ===== SHARED =====
function MonthNav({sel, set}) {
  const shift = d => { const[y,m]=sel.split("-").map(Number); const nm=m+d; if(nm<1)set(`${y-1}-12`);else if(nm>12)set(`${y+1}-01`);else set(`${y}-${String(nm).padStart(2,"0")}`); };
  return <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:16}}><button onClick={()=>shift(-1)} style={S.monthBtn}>◂</button><span style={{fontSize:15,fontWeight:600,color:"#E0E0E0",minWidth:80,textAlign:"center",fontFamily:"'DM Mono'"}}>{sel.replace("-",".")}</span><button onClick={()=>shift(1)} style={S.monthBtn}>▸</button></div>;
}
function NavBtn({icon,label,active,onClick,badge}) {
  return <button onClick={onClick} style={{background:"none",border:"none",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:2,padding:"6px 0",position:"relative",minWidth:48}}><span style={{fontSize:18,color:active?"#F0F0F0":"#555"}}>{icon}</span><span style={{fontSize:9,color:active?"#F0F0F0":"#666",fontFamily:"'DM Sans'"}}>{label}</span>{badge&&<div style={{position:"absolute",top:0,right:6,background:"#FF6B6B",borderRadius:8,padding:"1px 5px",fontSize:9,color:"#fff",fontFamily:"'DM Mono'",fontWeight:700}}>{badge}</div>}</button>;
}
function Chip({label,active,onClick,count,accent}) {
  return <button onClick={onClick} style={{background:active?(accent?"#3A1A1A":"#1A1A2A"):"#111",border:active?(accent?"1px solid #FF6B6B55":"1px solid #333"):"1px solid #1A1A1A",borderRadius:16,padding:"5px 12px",cursor:"pointer",fontSize:11,color:active?(accent?"#FFAA4C":"#F0F0F0"):"#666",fontFamily:"'DM Sans'",display:"flex",gap:4,alignItems:"center"}}>{label}{count!=null&&count>0&&<span style={{fontSize:9,background:"#333",borderRadius:8,padding:"1px 5px",color:"#999"}}>{count}</span>}</button>;
}

// ===== STYLES =====
const S = {
  root: { minHeight:"100vh",background:"#0C0C0C",color:"#E0E0E0",fontFamily:"'DM Sans','Noto Sans JP',sans-serif",maxWidth:440,margin:"0 auto",position:"relative" },
  content: { padding:"16px 16px 0" },
  nav: { position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:440,display:"flex",justifyContent:"space-around",alignItems:"center",padding:"6px 0 env(safe-area-inset-bottom,8px)",background:"#0C0C0CDD",backdropFilter:"blur(12px)",borderTop:"1px solid #1A1A1A",zIndex:100 },
  addBtn: { width:48,height:48,borderRadius:24,border:"none",cursor:"pointer",background:"linear-gradient(135deg,#4ADE80,#2563EB)",color:"#000",fontSize:24,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 4px 20px rgba(74,222,128,0.3)" },
  heroCard: { background:"#111",borderRadius:16,padding:"20px 18px",border:"1px solid #1A1A1A" },
  metricCard: { background:"#111",borderRadius:12,padding:14,border:"1px solid #1A1A1A" },
  card: { background:"#111",borderRadius:12,padding:14,border:"1px solid #1A1A1A" },
  alertCard: { background:"#1A1500",borderRadius:12,padding:"12px 14px",border:"1px solid #332A00",display:"flex",alignItems:"center",justifyContent:"space-between",cursor:"pointer",width:"100%",textAlign:"left",fontFamily:"'DM Sans','Noto Sans JP'" },
  modalOverlay: { position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",backdropFilter:"blur(4px)",zIndex:200,display:"flex",alignItems:"flex-end",justifyContent:"center" },
  modalSheet: { background:"#111",borderRadius:"20px 20px 0 0",padding:"4px 20px 32px",width:"100%",maxWidth:440,maxHeight:"85vh",overflowY:"auto",border:"1px solid #1A1A1A",borderBottom:"none" },
  amtInput: { background:"#0C0C0C",border:"1px solid #222",borderRadius:12,padding:"14px 16px",color:"#F0F0F0",fontSize:28,fontFamily:"'DM Mono'",fontWeight:700,width:"100%",boxSizing:"border-box",textAlign:"center",letterSpacing:"-0.03em",outline:"none" },
  textInput: { background:"#0C0C0C",border:"1px solid #222",borderRadius:10,padding:"10px 14px",color:"#E0E0E0",fontSize:13,fontFamily:"'DM Sans','Noto Sans JP'",width:"100%",boxSizing:"border-box",outline:"none" },
  textarea: { background:"#0C0C0C",border:"1px solid #222",borderRadius:10,padding:12,color:"#E0E0E0",fontSize:12,fontFamily:"'DM Mono'",resize:"vertical",width:"100%",boxSizing:"border-box",outline:"none" },
  primaryBtn: { padding:"12px",borderRadius:12,border:"none",cursor:"pointer",background:"#F0F0F0",color:"#000",fontSize:14,fontWeight:700,fontFamily:"'DM Sans','Noto Sans JP'",width:"100%" },
  monthBtn: { background:"none",border:"none",color:"#555",fontSize:16,cursor:"pointer",padding:"4px 8px" },
  sInput: { background:"#0C0C0C",border:"1px solid #222",borderRadius:8,padding:"8px 10px",color:"#E0E0E0",fontSize:12,fontFamily:"'DM Sans','Noto Sans JP'",outline:"none",boxSizing:"border-box" },
  ghostBtn: { background:"none",border:"1px dashed #333",borderRadius:8,padding:"8px 14px",color:"#888",fontSize:11,cursor:"pointer",fontFamily:"'DM Sans','Noto Sans JP'" },
};
