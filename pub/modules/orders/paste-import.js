/* BAR STOCK AI — Notepad stock-count importer
 * Exact catalogue-name matching only. Unknown or duplicate lines are never guessed.
 * Imported quantities fill the Count column; To order remains a manager/staff decision.
 */
function importOrderCounts(){
 const root=$("orderBuilder");
 const cycle=root?.dataset.orderCycle;
 const box=$("orderPaste");
 const output=$("orderImportResult");
 if(!cycle||!box||!output)return toast("Open a beer or spirit order first");
 const lines=box.value.split(/\r?\n/).map((raw,index)=>({raw:raw.trim(),line:index+1})).filter(x=>x.raw);
 if(!lines.length)return toast("Paste your stock counts first");
 const supplierId=$("orderSupplier")?.value||"";
 const catalogue=products.filter(p=>p.order_cycle===cycle&&(!supplierId||p.supplier_id===supplierId)).slice().sort((a,b)=>String(b.name).length-String(a.name).length);
 const imported=new Map(),duplicates=new Set(),unmatched=[];
 for(const entry of lines){
  let match=null,quantity=null;
  for(const product of catalogue){
   const name=String(product.name||"");
   if(entry.raw.slice(0,name.length).toLowerCase()!==name.toLowerCase())continue;
   const remainder=entry.raw.slice(name.length);
   const parsed=remainder.match(/^\s*(?:[:=,\t-]\s*)?(\d+(?:\.\d+)?)\s*$/);
   if(!parsed)continue;
   match=product;quantity=Number(parsed[1]);break;
  }
  if(!match){unmatched.push("Line "+entry.line+": "+entry.raw);continue}
  if(imported.has(match.id)||duplicates.has(match.id)){
   imported.delete(match.id);duplicates.add(match.id);continue;
  }
  imported.set(match.id,quantity);
 }
 const alreadyEntered=[...imported.keys()].some(id=>$( "count-"+id )?.value!=="");
 if(alreadyEntered&&!confirm("Some matching stock counts already have values. Replace those Count values with the pasted list?"))return;
 for(const [id,quantity] of imported){const field=$("count-"+id);if(field)field.value=String(quantity)}
 const duplicateNames=[...duplicates].map(id=>catalogue.find(p=>p.id===id)?.name||"Unknown product");
 const issues=[...unmatched,...duplicateNames.map(name=>"Duplicate line: "+name)];
 output.innerHTML='<div class="notice '+(issues.length?"warning":"success")+'"><strong>'+imported.size+' stock count(s) imported.</strong> The To order quantities have not been changed.'+
 (issues.length?'<ul>'+issues.map(item=>'<li>'+esc(item)+'</li>').join("")+'</ul>':' All pasted lines matched the selected order.')+'</div>';
 toast(imported.size+" stock count(s) imported");
}
