// Only migrate system labels; deal names, evidence and user-entered notes stay verbatim.
function upgradeWorkbook(data) {
  const oldKeys = ["調達直後の現預金","節目までの月数","節目までの最低残高","初回不足（月目）","36か月の最大不足","36か月目の残高","36か月目の月商","対象市場（年額）","売却時持分（%）","回収額","投資損益","回収倍率","年率（%）","目標に必要な株式価値"];
  const newKeys = ["Post-round cash","Months to milestone","Minimum cash to milestone","First shortfall (month)","Peak shortfall (36 months)","Cash at month 36","Revenue in month 36","Annual SAM","Ownership at exit (%)","Exit proceeds","Investment gain/loss","MOIC","IRR (%)","Required exit equity value"];
  const keys = new Map(oldKeys.map((k,i)=>[k,newKeys[i]]));
  ["Standard DCF","rNPV-DCF","LTV調整 DCF","VC法（Comps）"].forEach((key,i)=>{
    keys.set(key,methods[i]);
    keys.set(key+" 下限",methods[i]+" (low)");
    keys.set(key+" 上限",methods[i]+" (high)");
  });
  const decisions=new Map([["試算","Estimate"],["投資承認","Approve"],["条件付き承認","Approve with conditions"],["追加調査","Further diligence"],["保留","Hold"],["見送り","Pass"]]);
  for(const x of data.book??[data]){
    if(x.valuation)x.valuation={...valBlank(),...x.valuation};
    for(const h of x.history??[])if(h.valuation&&Object.keys(h.valuation).length)h.valuation={...valBlank(),...h.valuation};
    if(x.sample===true){
      for(const record of [x,...(x.history??[])]){
        const defaults={stage:"シード",sector:"医療機器・病院向けモニタリング",event:"量産開始",source:"架空の案件・全数値は仮定"};
        for(const [k,old] of Object.entries(defaults))if(record.a[k]===old)record.a[k]=englishDemo[k];
        if(record.valuation?.basis==="架空案件の仮定。比較先A・B・Cは例示。")record.valuation.basis=initialVal.basis;
      }
    }
    if(x.draft?.decision) x.draft.decision=decisions.get(x.draft.decision)??x.draft.decision;
    for(const h of x.history??[]){
      if(h.decision==="試算"&&h.reason==="比較用の控え")h.reason="Saved for comparison";
      h.decision=decisions.get(h.decision)??h.decision;
      h.results=Object.fromEntries(Object.entries(h.results).map(([key,value])=>[keys.get(key)??key,value==="36か月以内なし"?"None within 36 months":value]));
    }
  }
  return data;
}
const englishDemo={...a};
