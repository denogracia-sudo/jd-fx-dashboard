(() => {
  const API = String(window.JD_FX_API_BASE || '').replace(/\/+$/, '');
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = (v, d=2) => Number.isFinite(Number(v)) ? Number(v).toLocaleString(undefined,{maximumFractionDigits:d}) : '—';
  const panel = (title, sub, body) => '<div class="panel"><div class="panel-head"><div><h3>'+title+'</h3><div class="sub">'+sub+'</div></div></div>'+body+'</div>';
  const authHeaders = (extra={}) => ({...extra,...(window.jdFxSession?.access_token ? {Authorization:'Bearer '+window.jdFxSession.access_token} : {})});
  const call = async (path, timeoutMs=30000) => {
    if (!API) throw new Error('API base URL is not configured.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const r = await fetch(API + path, {headers:authHeaders({Accept:'application/json'}), signal:controller.signal});
      const data = await r.json().catch(()=>({}));
      if (!r.ok) throw new Error(data.detail || data.message || ('HTTP '+r.status));
      return data;
    } catch (error) {
      if (controller.signal.aborted) throw new Error('Request timed out after '+Math.round(timeoutMs/1000)+' seconds.');
      throw error;
    } finally {
      clearTimeout(timer);
    }
  };
  const nav = [
    ['overview','Overview','◫'],['scanner','Live Charts','⌁'],['algo','Opportunity Radar','⌖'],
    ['alerts','Opportunity Alerts','◷'],['backtest','Performance','▤'],['context','Market Context','▦'],['quality','Quality Scorecard','✓'],
    ['settings','Settings','⚙']
  ];
  const pages = [
    ['algo','Opportunity Radar','One workspace for intraday, multi-timeframe, multi-day and weekly opportunities.'],
    ['backtest','Performance','Resolved signal outcomes and evidence on historical signal quality.'],
    ['context','Market Context','News and scheduled economic releases that may affect current opportunities.']
  ];
  function addPage(id,title,sub,body) {
    const main=document.querySelector('main');
    const foot=main.querySelector('.foot');
    const s=document.createElement('section');
    s.className='page'; s.id='page-'+id;
    s.innerHTML='<div class="headline"><div><h2>'+title+'</h2><p>'+sub+'</p></div></div>'+body;
    main.insertBefore(s,foot);
  }
  function mount() {
    const sidebar=document.querySelector('.sidebar');
    if (!sidebar) return;
    const old=[...sidebar.querySelectorAll('.nav')];
    old.forEach(n=>n.remove());
    nav.forEach(([id,label,ico])=>{
      const n=document.createElement('div'); n.className='nav'+(id==='overview'?' active':'');
      n.dataset.page=id; n.tabIndex=0; n.setAttribute('role','button');
      n.innerHTML='<span class="ico">'+ico+'</span>'+label;
      n.addEventListener('click',()=>{window.showPage ? window.showPage(id) : switchPage(id);  if(id==='backtest'){loadPerformance();loadPaperTrades();} if(id==='context'){loadNews();loadCalendar();}});
      n.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();n.click();}});
      sidebar.insertBefore(n,sidebar.querySelector('.side-note'));
    });
    pages.forEach(([id,title,sub])=>{
      if(id==='algo') addPage(id,title,sub,
        '<div class="panel"><div class="live-toolbar"><label class="sub">Symbols <input id="algoSymbols" class="field" value="" placeholder="All 14 supported markets, or enter symbols" aria-label="Symbols"></label><label class="sub">Timeframes <input id="algoFrames" class="field" value="15m,1h,4h" aria-label="Timeframes"></label><button class="btn primary" id="algoRun">Run opportunity scan</button></div><p class="sub">One scan workspace for short-term and higher-timeframe setups. Scores are evidence rankings, not probabilities of profit. Only fresh provider candles are eligible.</p></div><div id="algoResults">'+empty('Run the scan to retrieve current multi-timeframe opportunities.')+'</div><div class="panel" style="margin-top:16px"><div class="panel-head"><div><h3>Background Discovery Feed</h3><div class="sub">Saved WATCH and DEVELOPING candidates from the independent scanner · not confirmed entries</div></div><button class="btn" id="candidateReload">Refresh candidates</button></div><div id="candidateResults">'+empty('Loading saved background candidates…')+'</div></div><div class="panel" style="margin-top:16px"><h3>Swing &amp; Position Opportunities</h3><div class="live-toolbar"><label class="sub">Symbols <input id="swingSymbols" class="field" value="" placeholder="All supported markets (or enter symbols)" aria-label="Swing scan symbols"></label><label class="sub">Holding horizon <select id="swingHorizon" class="field"><option value="multi_day">Multi-day · 2–5 trading days</option><option value="weekly">Weekly · 1–3 weeks</option></select></label><button class="btn primary" id="swingRun">Scan swing opportunities</button></div><p class="sub">Blank symbols scans the supported universe. Daily and weekly candle alignment is required for qualification. 2R, 3R and 4R are projections, not promises.</p><div id="swingResults">'+empty('Run the swing scan to rank multi-day and weekly candidates.')+'</div></div>');
      if(id==='backtest') addPage(id,title,sub,
        '<div class="notice">No file uploads are required. Historical signal performance and simulated paper-trade results are reported separately. Qualified Opportunity Radar candidates are recorded as 1-unit simulations; no broker orders are submitted.</div><div class="panel"><div class="panel-head"><div><h3>Paper trading ledger</h3><div class="sub" id="paperQuoteStatus">Persistent server ledger · refreshing quotes for open positions</div></div><button class="btn" id="paperReload">Refresh paper trades</button></div><div id="paperTrades">'+empty('Open the Performance page to load the persistent paper-trading ledger.')+'</div></div><div class="metrics"><div class="metric"><div class="label">Resolved signals</div><div class="value" id="perfResolved">—</div></div><div class="metric"><div class="label">Historical signal win rate</div><div class="value" id="perfWin">—</div></div><div class="metric"><div class="label">Signal expectancy (R)</div><div class="value" id="perfExpectancy">—</div></div><div class="metric"><div class="label">Signal losses</div><div class="value" id="perfLosses">—</div></div></div><div class="panel"><div class="panel-head"><div><h3>Performance report</h3><div class="sub">Fetched from /algo/performance</div></div><button class="btn" id="perfReload">Refresh report</button></div><pre class="jd-json" id="perfRaw">'+esc('No report loaded.')+'</pre></div>');
      if(id==='context') addPage(id,title,sub,
        '<div class="panel"><div class="panel-head"><div><h3>Market News</h3><div class="sub">Recent headlines to add context to active setups.</div></div><button class="btn" id="newsReload">Refresh news</button></div><div id="newsFeed">'+empty('Loading market headlines…')+'</div></div><div class="notice">Economic calendar coverage depends on configured FRED data and is not a complete global calendar.</div><div class="panel"><div class="panel-head"><div><h3>Economic Releases</h3><div class="sub">Upcoming scheduled releases</div></div><button class="btn" id="calendarReload">Refresh calendar</button></div><div id="calendarFeed">'+empty('Loading releases…')+'</div></div>');
    });
    const scanner=document.getElementById('page-scanner');
    if(scanner&&!document.getElementById('mpiPanel')){
      const chartPanel=scanner.querySelector('.panel');
      const layout=document.createElement('div');
      layout.className='mpi-chart-layout';
      const style=document.createElement('style');
      style.textContent='.mpi-chart-layout{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:12px;align-items:start;margin-bottom:13px}.mpi-chart-layout>.panel{margin:0;min-width:0}.mpi-chart-layout #mpiPanel{padding:12px}.mpi-chart-layout #mpiPanel .panel-head{display:block;margin-bottom:9px}.mpi-chart-layout #mpiPanel .panel-head .tag{display:inline-block;margin-top:7px;white-space:normal}.mpi-chart-layout #mpiPanel .live-toolbar{display:grid;grid-template-columns:1fr 1fr;gap:7px}.mpi-chart-layout #mpiPanel .live-toolbar label{display:block;min-width:0}.mpi-chart-layout #mpiPanel .live-toolbar .field{width:100%;padding:7px;font-size:12px}.mpi-chart-layout #mpiPanel #mpiRefresh{grid-column:1/-1;padding:7px}.mpi-chart-layout #mpiPanel .metrics{gap:6px}.mpi-chart-layout #mpiPanel .metric{padding:8px}.mpi-chart-layout #mpiPanel .metric .label{font-size:9px}.mpi-chart-layout #mpiPanel .metric .value{font-size:17px;margin-top:3px}.mpi-chart-layout #mpiPanel #mpiPressureReadout .metrics:nth-of-type(2) .value{font-size:12px!important;overflow-wrap:anywhere}.mpi-chart-layout #mpiPanel #mpiPressureReadout svg{height:82px!important}.mpi-chart-layout #mpiPanel #mpiMethod{font-size:9px;line-height:1.4;margin:8px 0 0}.mpi-chart-layout #mpiPanel #mpiPressureReadout .live-meta{font-size:10px}.mpi-chart-layout #mpiPanel #mpiPressureReadout .live-empty{padding:10px;font-size:10px}@media(max-width:950px){.mpi-chart-layout{grid-template-columns:1fr}.mpi-chart-layout #mpiPanel{order:2}}.mpi-chart-layout #mpiPanel .mpi-primary{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px;border:1px solid var(--line);border-radius:10px;margin:8px 0}.mpi-chart-layout #mpiPanel .mpi-direction{font-size:19px;font-weight:800;margin-top:3px}.mpi-chart-layout #mpiPanel .mpi-strength{font-size:12px;color:var(--muted);text-align:right}.mpi-chart-layout #mpiPanel .mpi-balance{display:grid;grid-template-columns:auto minmax(50px,1fr) auto;gap:9px;align-items:center;font-size:11px;color:var(--muted)}.mpi-chart-layout #mpiPanel .mpi-balance-track{height:7px;border-radius:8px;background:#f08b91;overflow:hidden}.mpi-chart-layout #mpiPanel .mpi-balance-track i{display:block;height:100%;background:#62c7a6}.mpi-chart-layout #mpiPanel .mpi-details{margin-top:10px;font-size:11px}.mpi-chart-layout #mpiPanel .mpi-details summary{cursor:pointer;color:var(--muted);padding:5px 0}.mpi-chart-layout #mpiPanel .mpi-current-price{display:flex;justify-content:space-between;align-items:center;padding:8px 0;font-size:12px}.mpi-chart-layout #mpiPanel .mpi-current-price strong{font-size:17px}.mpi-chart-layout #mpiPanel .mpi-pool{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;margin:6px 0}.mpi-chart-layout #mpiPanel .mpi-pool b{font-size:10px}.mpi-chart-layout #mpiPanel .mpi-pool-distance{font-size:11px;color:var(--muted);white-space:nowrap}';
      document.head.appendChild(style);
      const mpi=document.createElement('div');
      mpi.id='mpiPanel';mpi.className='panel';
      mpi.innerHTML='<div class="panel-head"><div><h3>MPI · Market Pressure</h3><div class="sub">A concise read on market control and nearby liquidity</div></div><span class="tag" id="mpiStatus">Waiting for sign-in</span></div><div class="live-toolbar"><label class="sub">Market <select id="mpiSymbol" class="field"><option value="EURUSD">EUR/USD</option><option value="GBPUSD">GBP/USD</option><option value="USDJPY">USD/JPY</option><option value="USDCAD">USD/CAD</option><option value="BTCUSD">BTC/USD</option><option value="XAUUSD">XAU/USD</option></select></label><label class="sub">Timeframe <select id="mpiTimeframe" class="field"><option value="15m">15m</option><option value="30m">30m</option><option value="1h" selected>1h</option><option value="4h">4h</option></select></label><button class="btn" id="mpiRefresh">↻ Refresh</button></div><div id="mpiPressureReadout">'+empty('Sign in to load a verified pressure reading.')+'</div><p class="sub" id="mpiMethod">Candle-derived estimate, not actual order flow or a trade signal.</p><div style="border-top:1px solid var(--line);margin-top:10px;padding-top:10px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b style="font-size:13px">Nearest liquidity</b><span class="tag" id="liquidityStatus">Waiting for fresh data</span></div><div id="mpiLiquidityReadout">'+empty('Sign in to load nearby liquidity.')+'</div><p class="sub" id="liquidityMethod">Estimated from candles; not a live order book.</p></div>';
      if(chartPanel){
        const parent=chartPanel.parentElement;
        parent.insertBefore(layout,chartPanel);
        layout.appendChild(chartPanel);
        layout.appendChild(mpi);
      }else{
        layout.appendChild(mpi);
        scanner.appendChild(layout);
      }
      $('mpiRefresh').addEventListener('click',refreshMpiWorkspace);
      $('mpiSymbol').addEventListener('change',refreshMpiWorkspace);
      $('mpiTimeframe').addEventListener('change',refreshMpiWorkspace);
      let authWaits=0;
      const authPoll=setInterval(()=>{authWaits++;if(window.jdFxSession?.access_token){clearInterval(authPoll);refreshMpiWorkspace();}else if(authWaits>=120)clearInterval(authPoll);},1000);
      setInterval(()=>{if(document.visibilityState==='visible'&&document.getElementById('page-scanner')?.classList.contains('active'))refreshMpiWorkspace();},60000);
    }
    const sideNote=sidebar.querySelector('.side-note');
    if(sideNote) sideNote.innerHTML='<b style="color:var(--gold)">Research mode</b><br>Manual decision support only. No broker execution or automated orders.';
    $('algoRun').onclick=scanAlgo; $('swingRun').onclick=scanSwing; $('candidateReload').onclick=loadBackgroundCandidates;
    $('perfReload').onclick=loadPerformance; $('paperReload').onclick=loadPaperTrades; $('newsReload').onclick=loadNews; $('calendarReload').onclick=loadCalendar;
    setInterval(()=>{if(document.visibilityState==='visible'&&document.getElementById('page-algo')?.classList.contains('active'))loadBackgroundCandidates();},300000);
  }
  function switchPage(id){document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+id));document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('active',n.dataset.page===id));if(id==='algo')loadBackgroundCandidates();}
  function empty(s){return '<div class="live-empty">'+esc(s)+'</div>';}
  function showError(id,e){const el=$(id);if(el)el.innerHTML=empty('Could not load data: '+(e.message||e));}
  async function autoRecordQualifiedPaperTrades(rows){
    const qualified=(rows||[]).filter(x=>{
      const a=x.alert||{},p=x.entry_plan||{};
      return a.status==='QUALIFIED_CANDIDATE' && ['BUY','SELL'].includes(a.side)
        && x.symbol && Number(p.stop_loss)>0 && Number(p.take_profit_1)>0
        && Number(p.reference_entry)>0 && a.signal_candle_utc;
    });
    let created=0,skipped=0,failed=0;
    for(const x of qualified){
      const a=x.alert,p=x.entry_plan;
      const key=[x.symbol,x.timeframe||'',a.side,a.signal_candle_utc].join('|');
      const storageKey='jdFxPaperAutoRecorded:'+key;
      if(localStorage.getItem(storageKey)){skipped++;continue;}
      try{
        // Do not reuse a scan-time reference price as a fill. The API obtains and
        // freshness-checks a new quote before opening the simulated position.
        const response=await fetch(API+'/paper/trades',{
          method:'POST',
          headers:authHeaders({Accept:'application/json','Content-Type':'application/json'}),
          body:JSON.stringify({symbol:x.symbol,side:a.side,units:1,
            stop_loss:Number(p.stop_loss),take_profit:Number(p.take_profit_1)})
        });
        const data=await response.json().catch(()=>({}));
        if(!response.ok)throw new Error(data.detail||('HTTP '+response.status));
        localStorage.setItem(storageKey,JSON.stringify({trade_id:data.trade?.id||null,created_at:new Date().toISOString()}));
        created++;
      }catch(error){failed++;}
    }
    return {qualified:qualified.length,created,skipped,failed};
  }
  function pressureLabel(value){
    return ({
      buyers_dominant:'Buyers dominant',
      sellers_dominant:'Sellers dominant',
      balanced:'Balanced',
      buy_pressure_strengthening:'Buy pressure strengthening',
      sell_pressure_strengthening:'Sell pressure strengthening',
      pressure_stable:'Pressure stable',
      pressure_shifting:'Pressure shifting'
    })[value]||String(value||'Unavailable').replaceAll('_',' ');
  }
  function pressureTrend(series){
    const values=(series||[]).map(x=>Number(x.buy_pressure_pct)).filter(Number.isFinite);
    if(values.length<2)return '<div class="live-empty">Trend unavailable until enough fresh candles are returned.</div>';
    const points=values.map((v,i)=>{
      const x=10+i*(580/(values.length-1));
      const y=150-Math.max(0,Math.min(100,v))*1.3;
      return x.toFixed(1)+','+y.toFixed(1);
    }).join(' ');
    return '<svg viewBox="0 0 600 170" role="img" aria-label="Recent estimated buy pressure trend" style="width:100%;height:150px;display:block"><path d="M10 20H590 M10 85H590 M10 150H590" stroke="currentColor" opacity=".13" fill="none"/><path d="M10 85H590" stroke="currentColor" opacity=".35" stroke-dasharray="4 5" fill="none"/><polyline points="'+points+'" fill="none" stroke="#62c7a6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  async function loadMarketPressure(){
    const status=$('mpiStatus');
    if(!status||!$('mpiSymbol')||!$('mpiTimeframe'))return;
    if(!window.jdFxSession?.access_token){status.textContent='Sign in to load protected market data';return;}
    const symbol=$('mpiSymbol').value,interval=$('mpiTimeframe').value;
    status.textContent='Checking fresh completed candles…';
    try{
      const d=await call('/market/pressure?symbol='+encodeURIComponent(symbol)+'&interval='+encodeURIComponent(interval)+'&lookback=20',45000);
      if(d.status!=='ok'){
        $('mpiPressureReadout').innerHTML=empty(d.message||d.reason||'A fresh, verified candle reading is not available.');
        $('mpiStatus').textContent=d.status==='stale_data'?'Stale feed · reading withheld':'No verified reading';
        return;
      }
      const buy=Math.max(0,Math.min(100,Number(d.buy_pressure_pct)||0));
      const sell=Math.max(0,Math.min(100,Number(d.sell_pressure_pct)||0));
      $('mpiPressureReadout').innerHTML=
        '<div class="metrics" style="grid-template-columns:repeat(2,minmax(0,1fr));margin:12px 0"><div class="metric"><div class="label">Buyer pressure</div><div class="value">'+fmt(buy,1)+'%</div></div><div class="metric"><div class="label">Seller pressure</div><div class="value">'+fmt(sell,1)+'%</div></div></div>'+
        '<div class="live-meta"><span>Buyer / seller balance</span><b>'+fmt(buy,1)+'% / '+fmt(sell,1)+'%</b></div>'+
        '<div style="height:12px;background:var(--panel2);border-radius:99px;overflow:hidden;display:flex;margin:8px 0 16px"><div style="width:'+buy+'%;background:#62c7a6"></div><div style="width:'+sell+'%;background:#f08b91"></div></div>'+
        '<div class="metrics" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:12px 0"><div class="metric"><div class="label">Dominance</div><div class="value" style="font-size:15px">'+esc(pressureLabel(d.dominance))+'</div></div><div class="metric"><div class="label">Momentum</div><div class="value" style="font-size:15px">'+esc(pressureLabel(d.momentum))+'</div></div><div class="metric"><div class="label">Net pressure</div><div class="value">'+fmt(d.net_pressure,3)+'</div></div></div>'+
        '<div class="sub" style="margin:8px 0">Recent pressure trend · buy-side estimate</div>'+pressureTrend(d.series)+
        '<div class="sub">Last completed candle (UTC): '+esc(d.latest_candle_utc||'—')+' · '+esc(d.candles_used||0)+' candles · '+esc(d.weighting||'candle proxy')+'</div>';
      $('mpiStatus').textContent='Fresh candle snapshot · '+symbol+' · '+interval;
      $('mpiMethod').textContent='Estimate derived from candle close location and body direction. '+(d.methodology?.warning||'Not actual order flow.');
    }catch(e){
      $('mpiPressureReadout').innerHTML=empty('Could not load MPI: '+(e.message||e));
      $('mpiStatus').textContent='Reading unavailable';
    }finally{
    }
  }
  async function loadLiquidityHeatmap(){
    const status=$('liquidityStatus'),el=$('mpiLiquidityReadout');
    if(!status||!el||!$('mpiSymbol')||!$('mpiTimeframe'))return;
    if(!window.jdFxSession?.access_token){status.textContent='Sign in required';return;}
    const symbol=$('mpiSymbol').value,interval=$('mpiTimeframe').value;
    status.textContent='Verifying completed candles…';
    try{
      const d=await call('/market/liquidity-heatmap?symbol='+encodeURIComponent(symbol)+'&interval='+encodeURIComponent(interval)+'&lookback=120&bins=28',45000);
      if(d.status!=='ok'){
        el.innerHTML=empty(d.message||d.reason||('Liquidity map unavailable: '+(d.status||'no verified data')));
        status.textContent=d.status==='stale_data'?'Stale feed · map withheld':'Map unavailable';
        return;
      }
      const pools=(d.liquidity_pools||[]);
      const buyPools=pools.filter(x=>x.side==='BUY_SIDE').slice(0,2);
      const sellPools=pools.filter(x=>x.side==='SELL_SIDE').slice(0,2);
      const poolRows=[...sellPools,...buyPools].map(x=>{
        const buy=x.side==='BUY_SIDE',tone=buy?'#8eb5ed':'#f08b91';
        return '<div class="mpi-pool"><div><b style="color:'+tone+'">'+(buy?'BUY-SIDE':'SELL-SIDE')+'</b><div class="sub">'+fmt(x.price,5)+'</div></div><div class="mpi-pool-distance">'+fmt(x.distance_pct,2)+'% away</div></div>';
      }).join('');
      const heatRows=(d.heatmap||[]).filter((x,i)=>i%2===0||i===Number(d.current_price_bucket)).slice().reverse();
      const maxActivity=Math.max(0.001,...heatRows.map(x=>Number(x.relative_activity)||0));
      const heat=heatRows.map(x=>{
        const activity=Math.max(0,Math.min(1,(Number(x.relative_activity)||0)/maxActivity));
        const isCurrent=Number.isInteger(Number(d.current_price_bucket))&&Number(d.current_price_bucket)===Number((d.heatmap||[]).findIndex(y=>y.price_mid===x.price_mid));
        return '<div style="display:grid;grid-template-columns:86px minmax(0,1fr) 40px;gap:8px;align-items:center;margin:4px 0;font-size:10px"><span style="font-variant-numeric:tabular-nums;color:var(--muted)">'+fmt(x.price_mid,5)+'</span><div style="height:12px;border-radius:4px;background:linear-gradient(90deg,rgba(98,199,166,'+(0.12+activity*.78)+'),rgba(142,181,237,'+(activity*.35)+'));border:1px solid '+(isCurrent?'var(--gold)':'transparent')+'"></div><b style="text-align:right">'+fmt(activity*100,0)+'%</b></div>';
      }).join('');
      el.innerHTML='<div class="mpi-current-price"><span>Current price</span><strong>'+fmt(d.current_price,5)+'</strong></div>'+(poolRows||empty('No nearby repeated swing levels found.'))+'<details class="mpi-details"><summary>View liquidity heatmap details</summary><div class="sub" style="margin:8px 0">Candle activity by price band · not exchange depth</div>'+heat+'<div class="sub" style="margin-top:10px">Last completed candle (UTC): '+esc(d.latest_candle_utc||'—')+' · '+esc(d.lookback_candles||0)+' candles · '+esc(d.data_source?.provider||'provider unavailable')+'</div></details>';
      status.textContent='Fresh candle map · '+symbol+' · '+interval;
      $('liquidityMethod').textContent=(d.volume_profile?.method||'Candle proxy')+'. '+(d.volume_profile?.warning||'')+' '+(d.methodology?.warning||'');
    }catch(e){
      el.innerHTML=empty('Could not load liquidity map: '+(e.message||e));
      status.textContent='Map unavailable';
    }finally{
     }
  }
  async function refreshMpiWorkspace(){
    const button=$('mpiRefresh');
    if(!button)return;
    if(!window.jdFxSession?.access_token){
      $('mpiStatus').textContent='Sign in to load protected market data';
      $('liquidityStatus').textContent='Sign in required';
      return;
    }
    button.disabled=true;
    button.textContent='Refreshing MPI + liquidity…';
    await Promise.all([loadMarketPressure(),loadLiquidityHeatmap()]);
    button.disabled=false;
    button.textContent='↻ Refresh MPI + liquidity';
  }
  async function loadBackgroundCandidates(){
    const el=$('candidateResults');
    if(!el)return;
    el.innerHTML=empty('Loading saved background candidates…');
    try{
      const data=await call('/opportunities/candidates?limit=30');
      const rows=data.candidates||[];
      if(!rows.length){el.innerHTML=empty('No saved background candidates yet. WATCH and DEVELOPING setups will appear here separately from confirmed entries.');return;}
      el.innerHTML=rows.map(item=>{
        const report=item.report||{},discovery=report.discovery||{},plan=report.entry_plan||{},stats=report.historical_setup_statistics||{};
        const evidence=(item.evidence||discovery.evidence||[]).map(v=>String(v).replaceAll('_',' ')).join(' · ');
        const entry=plan.reference_entry_after_signal_close??plan.reference_entry;
        return '<article class="live-card" style="margin:10px 0"><div class="live-card-top"><strong>'+esc(item.symbol)+' · '+esc(item.timeframe)+'</strong><span class="signal '+(item.side==='BUY'?'buy':'sell')+'">'+esc(item.side+' · '+item.stage)+'</span></div><p class="sub">'+esc(discovery.reason||'Early directional evidence; entry is not confirmed.')+'</p>'+(evidence?'<p class="sub">Evidence: '+esc(evidence)+'</p>':'')+'<div class="live-meta"><span>Reference entry</span><b>'+fmt(entry,5)+'</b></div><div class="live-meta"><span>Stop loss</span><b>'+fmt(plan.stop_loss,5)+'</b></div><div class="live-meta"><span>TP1 reference</span><b>'+fmt(plan.take_profit_1,5)+'</b></div><div class="live-meta"><span>Historical resolved samples</span><b>'+fmt(stats.resolved_samples,0)+'</b></div><p class="sub">Signal candle: '+esc(item.signal_candle_utc||'—')+' · Research candidate only; wait for separate entry confirmation.</p></article>';
      }).join('');
    }catch(e){el.innerHTML=empty('Background candidate feed unavailable: '+(e.message||e));}
  }
  async function scanAlgo(){
    const el=$('algoResults'), btn=$('algoRun');
    let symbols=$('algoSymbols').value.split(',').map(x=>x.trim().toUpperCase()).filter(Boolean);
    const frames=$('algoFrames').value.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean).slice(0,4);
    if(frames.length<2){el.innerHTML=empty('Enter 2–4 supported timeframes.');return;}
    if(new Set(symbols).size!==symbols.length){el.innerHTML=empty('Remove duplicate symbols before scanning.');return;}
    btn.disabled=true;btn.textContent='Preparing scan…';
    try{
      if(!symbols.length){
        const catalogue=await call('/instruments',30000);
        symbols=(catalogue.instruments||[]).map(x=>x.id).filter(Boolean);
      }
    }catch(e){el.innerHTML=empty('Could not load the supported instrument catalogue: '+e.message);btn.disabled=false;btn.textContent='Run opportunity scan';return;}
    if(symbols.length<1||symbols.length>14){el.innerHTML=empty('Scan 1–14 supported instruments, or leave symbols blank to scan the full 14-market catalogue.');btn.disabled=false;btn.textContent='Run opportunity scan';return;}
    btn.textContent='Scanning 0/'+symbols.length+'…';
    const allRows=[],failures=[];
    const render=()=>{
      const cards=allRows.map(x=>{
        const p=x.entry_plan||{},a=x.alert||{},d=x.discovery||{},side=a.side||'NO_TRADE',status=a.status||x.status||'—';
        const tf=x.timeframe||'—';
        const cls=side==='BUY'?'buy':side==='SELL'?'sell':'watch';
        const stage=d.stage||'UNAVAILABLE';
        const stageReason=d.reason||'Discovery stage is not supplied by the connected API version.';
        const evidence=(d.evidence||[]).map(v=>String(v).replaceAll('_',' ')).join(' · ');
        const levels=['reference_entry','stop_loss','take_profit_1'].map(k=>p[k]);
        return '<article class="live-card" style="margin:12px 0"><div class="live-card-top"><strong>'+esc(x.symbol||x.instrument_id||'Instrument')+' · '+esc(tf)+'</strong><span class="signal '+cls+'">'+esc(side+' · '+String(status).replaceAll('_',' '))+'</span></div><div class="live-meta"><span>Discovery stage</span><b>'+esc(stage.replaceAll('_',' '))+'</b></div><p class="sub">'+esc(stageReason)+'</p>'+(evidence?'<p class="sub">Evidence: '+esc(evidence)+'</p>':'')+'<div class="live-meta"><span>Confluence</span><b>'+fmt(x.confidence_score,1)+'</b></div><div class="live-meta"><span>Timeframe alignment</span><b>'+fmt(x.timeframe_agreement_pct,1)+'%</b></div><div class="live-meta"><span>Reference entry</span><b>'+fmt(levels[0],5)+'</b></div><div class="live-meta"><span>Stop loss</span><b>'+fmt(levels[1],5)+'</b></div><div class="live-meta"><span>TP1</span><b>'+fmt(levels[2],5)+'</b></div><p class="sub">'+esc(a.message||'Research candidate; check freshness and risk.')+'</p><p class="sub">Signal candle: '+esc(a.signal_candle_utc||'—')+'</p></article>';
      }).join('');
      const errorHtml=failures.length?'<div class="notice">Failed scans: '+failures.map(x=>esc(x.symbol)+' — '+esc(x.reason)).join(' · ')+'</div>':'';
      el.innerHTML='<div class="sub">Completed '+allRows.length+' result rows across '+symbols.length+' requested instruments. Results are displayed as they arrive.</div>'+cards+errorHtml+(allRows.length?'':'<div class="live-empty">No candidate rows returned yet. Failures and progress are shown above.</div>');
    };
    el.innerHTML=empty('Starting scan for '+symbols.length+' instruments…');
    try{
      for(let i=0;i<symbols.length;i++){
        btn.textContent='Scanning '+(i+1)+'/'+symbols.length+'…';
        el.insertAdjacentHTML('afterbegin',empty('Scanning '+symbols[i]+' ('+(i+1)+'/'+symbols.length+')…'));
        try{
          const d=await call('/algo/scan?symbols='+encodeURIComponent(symbols[i])+'&timeframes='+encodeURIComponent(frames.join(','))+'&notify=false',120000);
          const rows=d.results||d.signals||d.items||[];
          if(rows.length){ allRows.push(...rows); const paper=await autoRecordQualifiedPaperTrades(rows); if(paper.created||paper.failed) failures.push({symbol:symbols[i],reason:'Paper simulation: '+paper.created+' opened, '+paper.failed+' failed, '+paper.skipped+' already recorded.'}); } else failures.push({symbol:symbols[i],reason:'API returned no rows'});
        }catch(e){failures.push({symbol:symbols[i],reason:e.message||'request failed'});}
        render();
      }
      el.insertAdjacentHTML('afterbegin',empty('Scan finished · '+allRows.length+' result rows · '+failures.length+' instrument failures.'));
    }finally{btn.disabled=false;btn.textContent='Run opportunity scan';}
  }
  async function scanSwing(){
    const el=$('swingResults');
    const raw=$('swingSymbols').value.trim();
    const horizon=$('swingHorizon').value;
    let symbols=[];
    const rows=[];
    const failures=[];
    const render=()=>{
      const table=rows.length
        ? '<div class="panel"><div class="sub">Received '+rows.length+' of '+symbols.length+' instruments · '+(horizon==='weekly'?'1–3 weeks':'2–5 trading days')+' · partial results appear as each instrument completes.</div><div class="tablewrap"><table><thead><tr><th>Rank</th><th>Instrument</th><th>Direction</th><th>Daily / Weekly</th><th>Score</th><th>Entry</th><th>Stop</th><th>TP 2R</th><th>TP 3R</th><th>TP 4R</th><th>State</th></tr></thead><tbody>'+rows.map((x,i)=>{
          const p=x.entry_plan||{},t=x.timeframes||{},daily=t['1d']||{},weekly=t['1w']||{},side=x.alert?.side||'NO_TRADE',state=x.swing?.qualification||x.status||'unavailable';
          return '<tr><td>'+(i+1)+'</td><td>'+esc(x.symbol||'—')+'</td><td>'+esc(side)+'</td><td>'+esc(daily.direction||daily.status||'—')+' / '+esc(weekly.direction||weekly.status||'—')+'</td><td>'+fmt(x.swing?.rank_score,1)+'</td><td>'+fmt(p.reference_entry,5)+'</td><td>'+fmt(p.stop_loss,5)+'</td><td>'+fmt(p.take_profit_1,5)+'</td><td>'+fmt(p.take_profit_2,5)+'</td><td>'+fmt(p.take_profit_3,5)+'</td><td>'+esc(state.replaceAll('_',' '))+'</td></tr>';
        }).join('')+'</tbody></table></div></div>'
        : empty('No completed instrument results yet.');
      const notes=rows.map(x=>{
        const s=x.swing||{},p=x.entry_plan||{},t=x.timeframes||{},daily=t['1d']||{},weekly=t['1w']||{};
        const evidence=[...(daily.evidence||[]),...(weekly.evidence||[])].slice(0,8);
        const controls=(s.risk_controls||[]).map(v=>'<li>'+esc(v)+'</li>').join('');
        const warnings=[...(daily.warnings||[]),...(weekly.warnings||[])].join(' · ');
        return '<article class="live-card" style="margin:10px 0"><div class="live-card-top"><strong>'+esc(x.symbol||'Instrument')+' · '+esc(x.alert?.side||'NO_TRADE')+'</strong><span class="signal watch">'+esc((s.qualification||x.status||'unavailable').replaceAll('_',' '))+'</span></div><p class="sub">'+esc(s.expected_holding_period||'')+' · Rank score '+fmt(s.rank_score,1)+' (not a probability)</p><div class="live-meta"><span>Entry zone</span><b>'+fmt(p.entry_zone_low,5)+' – '+fmt(p.entry_zone_high,5)+'</b></div><div class="live-meta"><span>Stop distance</span><b>'+fmt(p.risk_distance,5)+'</b></div><div class="live-meta"><span>Daily / weekly feed</span><b>'+esc(daily.data_provider||'—')+' / '+esc(weekly.data_provider||'—')+'</b></div><div class="live-meta"><span>Latest completed candles (UTC)</span><b>'+esc(daily.latest_candle_utc||'—')+' / '+esc(weekly.latest_candle_utc||'—')+'</b></div><div class="live-meta"><span>Freshness</span><b>'+esc(daily.freshness?.reason||daily.error||'—')+' / '+esc(weekly.freshness?.reason||weekly.error||'—')+'</b></div><p class="sub">Evidence: '+esc(evidence.join(' · ')||s.qualification||'No aligned evidence')+'</p><p class="sub">'+esc(s.invalidation||'')+'</p>'+(warnings?'<p class="sub">Feed warnings: '+esc(warnings)+'</p>':'')+(controls?'<p class="sub"><b>Risk controls</b></p><ul>'+controls+'</ul>':'')+'</article>';
      }).join('');
      const failed=failures.length?'<div class="notice">Unavailable instruments: '+failures.map(x=>esc(x.symbol)+' ('+esc(x.reason)+')').join(' · ')+'</div>':'';
      el.innerHTML=table+(notes?'<div class="panel"><h3>Candidate notes &amp; data quality</h3>'+notes+'</div>':'')+failed;
    };
    try{
      if(raw){
        symbols=raw.split(',').map(x=>x.trim().toUpperCase()).filter(Boolean);
      }else{
        const catalogue=await call('/instruments',30000);
        symbols=(catalogue.instruments||[]).map(x=>x.id).filter(Boolean);
      }
      if(!symbols.length||symbols.length>14||new Set(symbols).size!==symbols.length){
        el.innerHTML=empty('Enter 1–14 unique supported symbols, or leave the field blank to scan the full catalogue.');return;
      }
      rows.sort((a,b)=>Number(b.swing?.rank_score||0)-Number(a.swing?.rank_score||0));
      render();
      for(let i=0;i<symbols.length;i++){
        el.insertAdjacentHTML('afterbegin',empty('Scanning '+symbols[i]+' · instrument '+(i+1)+' of '+symbols.length+' · completed results remain visible below…'));
        try{
          const d=await call('/algo/swing-scan?symbols='+encodeURIComponent(symbols[i])+'&horizon='+encodeURIComponent(horizon)+'&outputsize=300',120000);
          const item=(d.results||[])[0];
          if(item) rows.push(item);
          else failures.push({symbol:symbols[i],reason:'API returned no result'});
        }catch(e){
          failures.push({symbol:symbols[i],reason:e.message||'request failed'});
        }
        rows.sort((a,b)=>{
          const aq=a.swing?.qualification==='research_candidate'?1:0;
          const bq=b.swing?.qualification==='research_candidate'?1:0;
          return bq-aq||Number(b.swing?.rank_score||0)-Number(a.swing?.rank_score||0);
        });
        render();
      }
      el.insertAdjacentHTML('afterbegin',empty('Scan complete · '+rows.length+' results · '+failures.length+' unavailable instruments.'));
    }catch(e){showError('swingResults',e);}
  }
  async function loadSignals(){
    const el=$('signalsResults');el.innerHTML=empty('Loading signal history…');
    try{const [a,p]=await Promise.all([call('/alerts/history'),call('/algo/performance')]);
      const events=a.events||a.alerts||[];
      const stats=p.summary||p.metrics||p;
      el.innerHTML='<div class="metrics"><div class="metric"><div class="label">Historical win rate</div><div class="value">'+fmt(stats.win_rate_pct??stats.win_rate,1)+(stats.win_rate_pct!=null||stats.win_rate!=null?'%':'')+'</div></div><div class="metric"><div class="label">Expectancy (R)</div><div class="value">'+fmt(stats.expectancy_r??stats.expectancy,2)+'</div></div><div class="metric"><div class="label">Resolved</div><div class="value">'+fmt(stats.resolved??stats.resolved_count??stats.resolved_samples??stats.total_resolved,0)+'</div></div><div class="metric"><div class="label">Alert records</div><div class="value">'+events.length+'</div></div></div><div class="tablewrap"><table><thead><tr><th>Instrument</th><th>Side</th><th>Timeframe</th><th>Status</th><th>Signal candle</th></tr></thead><tbody>'+events.slice(0,50).map(x=>'<tr><td>'+esc(x.symbol||x.instrument_id)+'</td><td>'+esc(x.side)+'</td><td>'+esc(x.timeframe)+'</td><td>'+esc(x.status||x.alert_status)+'</td><td>'+esc(x.signal_candle_utc||x.created_at)+'</td></tr>').join('')+'</tbody></table></div>';
    }catch(e){showError('signalsResults',e);}
  }
  async function loadPerformance(){
    try{const d=await call('/algo/performance');const s=d.summary||d.metrics||d;
      $('perfResolved').textContent=fmt(s.resolved??s.resolved_count??s.resolved_samples??s.total_resolved,0);
      $('perfWin').textContent=fmt(s.win_rate_pct??s.win_rate,1)+(s.win_rate_pct!=null||s.win_rate!=null?'%':'');
      $('perfExpectancy').textContent=fmt(s.expectancy_r??s.expectancy,2)+'R';
      $('perfLosses').textContent=fmt(s.losses,0);
      $('perfRaw').textContent=JSON.stringify(d,null,2);
    }catch(e){$('perfRaw').textContent='Could not load performance report: '+e.message;}
  }
  async function loadNews(){
    const el=$('newsFeed');el.innerHTML=empty('Loading headlines…');
    try{const d=await call('/news');const rows=d.items||d.articles||d.headlines||[];
      el.innerHTML=rows.length?rows.slice(0,40).map(x=>'<div class="jd-feed-item"><div><b>'+esc(x.title||x.headline||'Untitled headline')+'</b><div class="sub">'+esc(x.source||x.publisher||'News source')+' · '+esc(x.published_at||x.pubDate||x.date||'')+'</div><p class="sub">'+esc(x.summary||x.description||'')+'</p></div>'+(x.url||x.link?'<a target="_blank" rel="noopener noreferrer" href="'+esc(x.url||x.link)+'">Open source ↗</a>':'')+'</div>').join(''):empty('The news endpoint returned no headlines.');
    }catch(e){showError('newsFeed',e);}
  }
  async function loadCalendar(){
    const el=$('calendarFeed');el.innerHTML=empty('Loading releases…');
    try{const d=await call('/calendar?days=14');const rows=d.events||d.releases||d.results||[];
      el.innerHTML=rows.length?'<div class="tablewrap"><table><thead><tr><th>Date</th><th>Release</th><th>Country</th><th>Series</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.date||x.release_date||x.datetime)+'</td><td>'+esc(x.name||x.title||x.release_name)+'</td><td>'+esc(x.country||'US')+'</td><td>'+esc(x.series_id||x.id||'FRED')+'</td></tr>').join('')+'</tbody></table></div>':empty('No upcoming FRED releases returned. Check FRED_API_KEY configuration and endpoint availability.');
    }catch(e){showError('calendarFeed',e);}
  }
  async function openPaperTrade(){
    const symbol=$('paperSymbol').value,side=$('paperSide').value,entry=Number($('paperEntry').value),units=Number($('paperUnits').value),stop=$('paperStop').value?Number($('paperStop').value):null,target=$('paperTarget').value?Number($('paperTarget').value):null;
    if(!(entry>0&&units>0)){alert('Enter a valid entry price and positive units.');return;}
    if(stop!=null&&((side==='BUY'&&stop>=entry)||(side==='SELL'&&stop<=entry))){alert('Stop loss must be below entry for BUY and above entry for SELL.');return;}
    if(target!=null&&((side==='BUY'&&target<=entry)||(side==='SELL'&&target>=entry))){alert('Take profit must be above entry for BUY and below entry for SELL.');return;}
    try{const r=await fetch(API+'/paper/trades',{method:'POST',headers:authHeaders({Accept:'application/json','Content-Type':'application/json'}),body:JSON.stringify({symbol,side,entry_price:entry,units,stop_loss:stop,take_profit:target})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.detail||('HTTP '+r.status));await loadPaperTrades();$('paperEntry').value='';$('paperStop').value='';$('paperTarget').value='';}catch(e){alert('Could not save simulated trade: '+e.message);}
  }
  async function closePaperTrade(id){
    if(!confirm('Close this simulated position using the latest observed quote?'))return;
    try{const r=await fetch(API+'/paper/trades/'+encodeURIComponent(id)+'/close',{method:'POST',headers:authHeaders({Accept:'application/json','Content-Type':'application/json'}),body:JSON.stringify({})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.detail||('HTTP '+r.status));await loadPaperTrades();}catch(e){alert('Could not close simulated trade: '+e.message);}
  }
  async function loadPaperTrades(){
    const el=$('paperTrades');if(!el)return;el.innerHTML=empty('Refreshing server-side paper ledger and monitoring open positions…');
    try{const d=await call('/paper/trades?refresh=true',60000),rows=d.trades||[],update=d.refresh||{};$('paperQuoteStatus').textContent='Server ledger · '+rows.length+' trades · '+(update.auto_closed||0)+' auto-closed · '+(update.quote_errors||[]).length+' quote errors · '+new Date().toLocaleTimeString();
      el.innerHTML=rows.length?'<div class="tablewrap"><table><thead><tr><th>Pair</th><th>Side</th><th>Entry</th><th>Units</th><th>Stop</th><th>Target</th><th>Status</th><th>Unrealized / realized P&L</th><th>Close</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.symbol)+'</td><td>'+esc(x.side)+'</td><td>'+fmt(x.entry_price,5)+'</td><td>'+fmt(x.units,4)+'</td><td>'+fmt(x.stop_loss,5)+'</td><td>'+fmt(x.take_profit,5)+'</td><td>'+esc(x.status)+(x.close_reason?' · '+esc(x.close_reason):'')+'</td><td>'+fmt(x.status==='CLOSED'?x.realized_pnl:x.unrealized_pnl,5)+'</td><td>'+(x.status==='OPEN'?'<button class="small-action" data-paper-close="'+esc(x.id)+'">Close</button>':'—')+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">No simulated positions in the server ledger yet.</div>';
    }catch(e){showError('paperTrades',e);$('paperQuoteStatus').textContent='Server ledger unavailable: '+e.message;}
  }
  async function loadPaperQuotes(){try{const d=await call('/market/quotes?symbols=EURUSD,GBPUSD,USDJPY,USDCAD,XAUUSD,BTCUSD,ETHUSD');const q=d.quotes||[];$('paperQuoteStatus').textContent=q.length+' quote snapshots returned · '+new Date().toLocaleTimeString();}catch(e){$('paperQuoteStatus').textContent='Quotes unavailable: '+e.message;}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();