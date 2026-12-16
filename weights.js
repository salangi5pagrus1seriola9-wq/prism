const blankMix=Object.fromEntries(methods.map((_,i)=>['wt'+i,0]));
const valBlank=()=>({...blankMix,...gateBlank,...scBlank,...evBlank});
function gatesUnset(v){return Object.keys(gateBlank).every(k=>v[k]===gateBlank[k])}
function weighted(values,v){
  if(!methods.some((_,i)=>v['wt'+i]>0))return null;
  return values.reduce((acc,n,i)=>acc+n*v['wt'+i]/100,0)
}
function weightPanel(gs){
 const blend=weighted(gs.map(g=>g.base),valuation);
 return '<article><div class="row"><div><h2>Weighted pre-money valuation</h2><div class="num">'+(blend===null?'Not set':f(blend)+'<span>JPY m</span>')+'</div><small>'+(blend===null?'Assign weights to the methods you use.':fmt(Math.abs(blend-a.pre))+(blend<a.pre?' below':blend>a.pre?' above':' difference from')+' proposed valuation')+'</small></div><div class="row"><button onclick="editVal(true)">Edit stages</button><button class="primary" onclick="editWeights()">Edit weights</button></div></div>'+
 (gatesUnset(valuation)?'<p class="alert">Stages not configured. The Stage-gated DCF row shows net cash only. Edit stages before assigning it a weight.</p>':'')+
 (scUnset(valuation)?'<p class="alert">Scenarios not configured. The Scenario-weighted VC row shows the negative round size only. Edit scenarios before assigning it a weight.</p>':'')+
 (blend===null?'':'<div style="display:flex;height:9px;border-radius:4px;overflow:hidden;margin:16px 0 10px">'+methods.map((t,i)=>'<span style="background:'+palette[i]+';width:'+valuation['wt'+i]+'%"></span>').join('')+'</div><div class="legend">'+methods.map((t,i)=>'<span><i style="border-color:'+palette[i]+'"></i>'+t+' <b>'+f(valuation['wt'+i])+'%</b></span>').join('')+'</div>')+
 '<small>Weights reflect confidence in each method, not development success rates. Use 0% to exclude a method.</small></article>'
}
function editWeights(){
 const box=$('valuationDialog'),bases=methods.map((_,i)=>gridFor(i).base)
 box.innerHTML='<form><div class="row"><h2>Method weights</h2><button type="button" onclick="this.closest(\'dialog\').close()">Cancel</button></div><p class="muted">Assign a total of 100%. Each contribution equals the base equity value times its weight. Amounts in JPY m.</p><div class="scroll"><table><thead><tr><th>Method</th><th>Base</th><th>Weight (%)</th><th>Contribution</th></tr></thead><tbody>'+
 methods.map((t,i)=>'<tr><td>'+t+'</td><td>'+f(bases[i])+'</td><td><input aria-label="'+t+' weight" name="wt'+i+'" type="number" min="0" max="100" step="any" style="width:92px;display:inline;text-align:right" value="'+valuation['wt'+i]+'" required></td><td id="con'+i+'"></td></tr>').join('')+'</tbody></table></div><div class="row" style="margin:14px 0"><button type="button" id="even">Equal weights</button><strong id="sumW"></strong></div><div class="soft" aria-live="polite" id="previewW"></div><div class="row buttons"><small>Only applied weights enter saved estimates and IC decisions.</small><button class="primary" id="applyW">Apply weights</button></div></form>'
 const inputs=[...box.querySelectorAll('input')];
 function refresh(){
  const ws=inputs.map(el=>el.valueAsNumber),total=ws.reduce((a,b)=>a+b,0),valid=inputs.every(el=>el.validity.valid)&&Math.abs(total-100)<1e-7
  ws.forEach((w,i)=>$('con'+i).textContent=inputs[i].validity.valid?f(bases[i]*w/100):'—')
  $('sumW').textContent='Total: '+(Number.isFinite(total)?f(total)+'%':'—')+' / 100%'
  $('applyW').disabled=!valid;$('applyW').style.opacity=valid?1:.45
  const mix=Object.fromEntries(ws.map((n,i)=>['wt'+i,n]))
  $('previewW').textContent=valid?'Weighted pre-money: '+fmt(weighted(bases,mix)):'Enter weights from 0% to 100% that add up to 100%.'
  if(ws[4]>0&&gatesUnset(valuation)){$('previewW').textContent='Edit stages first, or assign 0% to Stage-gated DCF.';$('applyW').disabled=true;return null}
  if(ws[5]>0&&scUnset(valuation)){$('previewW').textContent='Edit scenarios first, or assign 0% to Scenario-weighted VC.';$('applyW').disabled=true;return null}
  return valid?mix:null
 }
 $('even').onclick=()=>{const n=inputs.length,base=Math.floor(100/n),extra=100-base*n;inputs.forEach((el,i)=>el.value=base+(i<extra?1:0));refresh()}
 const form=box.querySelector('form')
 form.oninput=refresh
 form.onsubmit=e=>{e.preventDefault();const mix=refresh();if(!mix)return;Object.assign(valuation,mix);changed();box.close();render()}
 refresh();box.showModal();box.scrollTop=0
}
