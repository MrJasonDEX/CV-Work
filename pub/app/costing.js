/* TavernStack Menu & Costing — recipe-level GP and ingredient costing */
(()=> {
'use strict';
const $m=id=>document.getElementById(id),val=id=>$m(id)?.value??'';
const escM=x=>typeof esc==='function'?esc(x??''):String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const msgM=x=>typeof toast==='function'?toast(x):alert(x);
const moneyM=x=>'£'+Number(x||0).toFixed(2);
const units=['ml','cl','l','g','kg','each','pint','measure'];
let recipeData=[],ingredientData=[],productData=[],costMap=new Map(),snapshotMap=new Map(),settings={price_rise_threshold_percent:5,rounding_increment:.05,default_measure_ml:25};
const toBase=(qty,unit)=>{const f={ml:1,cl:10,l:1000,g:1,kg:1000,each:1,pint:568.261,measure:Number(settings.default_measure_ml||25)};return f[unit]===undefined?null:Number(qty)*f[unit]};
const dimension=unit=>['ml','cl','l','pint','measure'].includes(unit)?'volume':['g','kg'].includes(unit)?'mass':unit==='each'?'count':null;
function productCost(product,qty,unit){
 if(!product||product.unit_cost===null||product.unit_cost===undefined||Number(product.unit_cost)<=0)return {cost:null,missing:product?.name||'Unknown ingredient'};
 if(!product.content_quantity||!product.content_unit)return {cost:null,missing:product.name+' (pack contents not configured)'};
 if(dimension(unit)!==dimension(product.content_unit))return {cost:null,missing:product.name+' (unit mismatch)'};
 const q=toBase(qty,unit),pack=toBase(product.content_quantity,product.content_unit);
 if(q===null||!pack||pack<=0)return {cost:null,missing:product.name+' (invalid unit conversion)'};
 return {cost:Number(product.unit_cost)*(q/pack),missing:null};
}
function recipeCost(id,seen=new Set()){
 if(seen.has(id))return {cost:null,missing:['Sub-recipe loop']};
 const recipe=recipeData.find(x=>x.id===id);if(!recipe)return {cost:null,missing:['Recipe not found']};
 const next=new Set(seen);next.add(id);let total=0,missing=[];
 const ingredients=ingredientData.filter(x=>x.recipe_id===id);
 if(!ingredients.length)missing.push('No ingredients added');
 for(const ing of ingredients){
  if(ing.product_id){const p=productData.find(x=>x.id===ing.product_id),r=productCost(p,Number(ing.quantity),ing.unit);if(r.missing)missing.push(r.missing);else total+=r.cost}
  else if(ing.sub_recipe_id){const sub=recipeData.find(x=>x.id===ing.sub_recipe_id),r=recipeCost(ing.sub_recipe_id,next);if(r.missing.length)missing.push(...r.missing.map(x=>(sub?.name||'Sub-recipe')+': '+x));else if(!sub||dimension(ing.unit)!==dimension(sub.yield_unit))missing.push((sub?.name||'Sub-recipe')+' (yield unit mismatch)');else{const q=toBase(ing.quantity,ing.unit),yieldBase=toBase(sub.yield_quantity,sub.yield_unit);if(!yieldBase)missing.push((sub?.name||'Sub-recipe')+' (invalid yield)');else total+=r.cost*(q/yieldBase)}}
 }
 const portions=Number(recipe.yield_quantity||1),costPerPortion=missing.length?null:total/portions;
 const netSell=Number(recipe.selling_price_inc_vat||0)/(1+Number(recipe.vat_rate_percent||20)/100);
 const gp=costPerPortion!==null&&netSell>0?(netSell-costPerPortion)/netSell*100:null;
 return {cost:missing.length?null:total,costPerPortion,gp,missing:[...new Set(missing)],netSell};
}
function priceForGp(cost,vat,gp,rounding){
 const net=cost/(1-gp/100),gross=net*(1+vat/100),step=Number(rounding||.05);
 return Math.ceil((gross-1e-9)/step)*step;
}
window.menuCostingPage=async function(){
 if(!manager())return '<div class="notice error">Manager access required.</div>';
 const [r,ri,p,s,a,set]=await Promise.all([
  db.from('recipes').select('*').eq('workspace_id',workspace).eq('active',true).order('name'),
  db.from('recipe_ingredients').select('*').eq('workspace_id',workspace).order('sort_order'),
  db.from('products').select('id,name,unit_cost,content_quantity,content_unit,stock_unit,active').eq('workspace_id',workspace).eq('active',true).order('name'),
  db.from('recipe_cost_snapshots').select('*').eq('workspace_id',workspace),
  db.from('recipe_price_alerts').select('*').eq('workspace_id',workspace).order('created_at',{ascending:false}).limit(100),
  db.from('recipe_settings').select('*').eq('workspace_id',workspace).maybeSingle()
 ]);
 const err=[r,ri,p,s,a,set].find(x=>x.error);if(err)return '<div class="notice error">'+escM(err.error.message)+'</div>';
 recipeData=r.data||[];ingredientData=ri.data||[];productData=p.data||[];snapshotMap=new Map((s.data||[]).map(x=>[x.recipe_id,x]));settings={...settings,...(set.data||{})};
 costMap=new Map(recipeData.map(x=>[x.id,recipeCost(x.id)]));
 const rows=recipeData.map(x=>{const c=costMap.get(x.id),old=snapshotMap.get(x.id);return {...x,...c,oldCost:old?.total_cost}}).sort((a,b)=>(a.gp??-1)-(b.gp??-1));
 const pending=(a.data||[]).filter(x=>x.status==='pending');
 for(const x of rows){
  if(x.cost!==null){
   const old=snapshotMap.get(x.id),threshold=Number(settings.price_rise_threshold_percent||5);
   if(old?.total_cost>0&&x.cost>Number(old.total_cost)*(1+threshold/100)&&!pending.some(z=>z.recipe_id===x.id)){
    await db.from('recipe_price_alerts').insert({workspace_id:workspace,recipe_id:x.id,old_cost:Number(old.total_cost),new_cost:x.cost,old_gp_percent:old.gp_percent,new_gp_percent:x.gp,threshold_percent:threshold,details:{reason:'ingredient cost increase detected during recalculation'}});
   }
   await db.from('recipe_cost_snapshots').upsert({workspace_id:workspace,recipe_id:x.id,total_cost:x.cost,cost_per_portion:x.costPerPortion,gp_percent:x.gp,missing_ingredients:[]},{onConflict:'workspace_id,recipe_id'});
  }else{
   await db.from('recipe_cost_snapshots').upsert({workspace_id:workspace,recipe_id:x.id,total_cost:null,cost_per_portion:null,gp_percent:null,missing_ingredients:x.missing},{onConflict:'workspace_id,recipe_id'});
  }
 }
 const alertRows=pending.map(x=>'<tr><td>'+escM(recipeData.find(r=>r.id===x.recipe_id)?.name||'Recipe')+'</td><td>'+moneyM(x.old_cost)+'</td><td>'+moneyM(x.new_cost)+'</td><td>'+Number(x.old_gp_percent||0).toFixed(1)+'% → '+(x.new_gp_percent===null?'—':Number(x.new_gp_percent).toFixed(1)+'%')+'</td><td>'+Number(x.threshold_percent).toFixed(1)+'%</td><td><button class="soft" onclick="resolveRecipeAlert(\''+x.id+'\',\'acknowledged\')">Acknowledge</button> <button onclick="resolveRecipeAlert(\''+x.id+'\',\'dismissed\')">Dismiss</button></td></tr>').join('');
 const tableRows=rows.map(x=>{
  const gp=x.gp===null?'<span class="pill red">Cost missing</span>':Number(x.gp).toFixed(1)+'%';
  const suggest=x.costPerPortion===null?'—':moneyM(priceForGp(x.costPerPortion,x.vat_rate_percent,x.target_gp_percent,settings.rounding_increment));
  return '<tr><td><strong>'+escM(x.name)+'</strong><div class="small muted">'+escM(x.category)+' · '+escM(x.recipe_type)+'</div></td><td>'+(x.costPerPortion===null?'—':moneyM(x.costPerPortion))+'</td><td>'+moneyM(x.selling_price_inc_vat)+'</td><td>'+gp+'</td><td>'+Number(x.target_gp_percent).toFixed(1)+'%</td><td>'+suggest+'</td><td>'+(x.missing.length?'<div class="small" style="color:var(--ts-danger)">'+escM(x.missing.join('; '))+'</div>':'—')+'</td><td><button onclick="openRecipeEditor(\''+x.id+'\')">Edit</button> <button class="soft" onclick="recipeWhatIf(\''+x.id+'\')">What if?</button></td></tr>';
 }).join('');
 const total=rows.length,missing=rows.filter(x=>x.missing.length).length,below=rows.filter(x=>x.gp!==null&&x.gp<x.target_gp_percent).length;
 return '<div class="welcome-panel"><div><div class="eyebrow">MENU ENGINEERING</div><h2>Menu & costing</h2><p>Recipe costs from current purchase costs (ex VAT), selling prices inc VAT, gross margin and ingredient price movement.</p></div><div class="welcome-mark">£</div></div><div class="grid"><div class="card"><div class="stat-label">RECIPES</div><div class="stat">'+total+'</div></div><div class="card"><div class="stat-label">MISSING COST DATA</div><div class="stat">'+missing+'</div></div><div class="card"><div class="stat-label">BELOW TARGET GP</div><div class="stat">'+below+'</div></div><div class="card"><div class="stat-label">MARGIN ALERTS</div><div class="stat">'+pending.length+'</div></div></div><div class="toolbar"><input id="recipeSearch" placeholder="Search recipes…" oninput="filterRecipes()"><button class="primary" onclick="openRecipeEditor()">+ Add recipe</button><button onclick="exportMenuCosting()">Export costing CSV</button></div><div class="card"><div class="table-wrap"><table id="recipeTable"><thead><tr><th>Recipe</th><th>Portion cost ex VAT</th><th>Selling price inc VAT</th><th>GP</th><th>Target GP</th><th>Suggested price</th><th>Missing cost / ingredients</th><th></th></tr></thead><tbody>'+ (tableRows||'<tr><td colspan="8" class="empty">Create a recipe to begin costing your menu.</td></tr>')+'</tbody></table></div></div><div class="section"><h2>Ingredient price-rise alerts</h2></div><div class="card"><div class="table-wrap"><table><thead><tr><th>Recipe</th><th>Old cost</th><th>New cost</th><th>GP movement</th><th>Threshold</th><th></th></tr></thead><tbody>'+ (alertRows||'<tr><td colspan="6" class="empty">No outstanding margin alerts.</td></tr>')+'</tbody></table></div></div><div class="card"><h3>Costing settings</h3><div class="form-grid"><div><label>Price rise alert threshold (%)</label><input id="recipeThreshold" type="number" min="1" max="100" step=".5" value="'+Number(settings.price_rise_threshold_percent)+'"></div><div><label>Suggested selling price rounding</label><select id="recipeRounding"><option value=".05" '+(Number(settings.rounding_increment)===.05?'selected':'')+'>Nearest 5p upwards</option><option value=".10" '+(Number(settings.rounding_increment)===.10?'selected':'')+'>Nearest 10p upwards</option></select></div><div><label>Default spirit measure (ml)</label><input id="recipeMeasure" type="number" min="1" max="100" step="1" value="'+Number(settings.default_measure_ml)+'"></div></div><button class="soft" onclick="saveRecipeSettings()">Save settings</button></div><p class="small muted">Costs use the latest product unit_cost ex VAT and require pack contents to be configured. Missing data is flagged rather than treated as £0.00. GP is calculated against selling price excluding VAT.</p>';
};
window.filterRecipes=function(){const q=val('recipeSearch').toLowerCase();document.querySelectorAll('#recipeTable tbody tr').forEach(r=>r.style.display=r.textContent.toLowerCase().includes(q)?'':'none')};
function recipeIngredientRow(ing={}){
 const opts='<option value="">Choose stock product</option>'+productData.map(p=>'<option value="'+p.id+'" '+(ing.product_id===p.id?'selected':'')+'>'+escM(p.name)+'</option>').join('')+'<optgroup label="Sub-recipes">'+recipeData.filter(r=>r.recipe_type==='sub_recipe').map(r=>'<option value="sub:'+r.id+'" '+(ing.sub_recipe_id===r.id?'selected':'')+'>'+escM(r.name)+'</option>').join('')+'</optgroup>';
 return '<div class="form-grid recipe-ingredient-row" style="align-items:end;margin:10px 0"><div><label>Ingredient</label><select class="recipe-ing-product">'+opts+'</select></div><div><label>Quantity</label><input class="recipe-ing-qty" type="number" min=".0001" step=".0001" value="'+(ing.quantity||'')+'"></div><div><label>Unit</label><select class="recipe-ing-unit">'+units.map(u=>'<option '+(ing.unit===u?'selected':'')+'>'+u+'</option>').join('')+'</select></div><div><button type="button" onclick="this.closest(\'.recipe-ingredient-row\').remove()">Remove</button></div></div>';
}
window.openRecipeEditor=async function(id){
 if(!manager())return msgM('Manager access required.');
 const r=recipeData.find(x=>x.id===id)||{},ingredients=id?ingredientData.filter(x=>x.recipe_id===id):[];
 const venueOptions=(venues||[]).map(x=>'<option value="'+x.id+'" '+(x.id===r.venue_id?'selected':'')+'>'+escM(x.name)+'</option>').join('');
 $m('modal').innerHTML='<div class="modal-bg"><div class="modal" style="max-width:900px"><div class="modal-head"><h2>'+(id?'Edit recipe':'New recipe')+'</h2><button onclick="closeModal()">✕</button></div><div class="form-grid"><div><label>Recipe name</label><input id="recipeName" value="'+escM(r.name||'')+'"></div><div><label>Category</label><input id="recipeCategory" value="'+escM(r.category||'Drinks')+'"></div><div><label>Type</label><select id="recipeType">'+['drink','cocktail','dish','sub_recipe'].map(x=>'<option '+(x===(r.recipe_type||'drink')?'selected':'')+'>'+x+'</option>').join('')+'</select></div><div><label>Venue</label><select id="recipeVenue"><option value="">All venues</option>'+venueOptions+'</select></div><div><label>Yield quantity</label><input id="recipeYield" type="number" min=".0001" step=".0001" value="'+Number(r.yield_quantity||1)+'"></div><div><label>Yield unit</label><select id="recipeYieldUnit">'+units.map(u=>'<option '+(u===(r.yield_unit||'each')?'selected':'')+'>'+u+'</option>').join('')+'</select></div><div><label>Selling price inc VAT (£)</label><input id="recipePrice" type="number" min="0" step=".01" value="'+Number(r.selling_price_inc_vat||0)+'"></div><div><label>VAT rate (%)</label><input id="recipeVat" type="number" min="0" max="100" step=".5" value="'+Number(r.vat_rate_percent??20)+'"></div><div><label>Target GP (%)</label><input id="recipeTarget" type="number" min="0" max="99.9" step=".1" value="'+Number(r.target_gp_percent??70)+'"></div></div><div class="section"><h3>Ingredients</h3><div class="small muted">Enter the quantity used in this recipe. Stock product costs are taken ex VAT from the latest recorded purchase price.</div></div><div id="recipeIngredientRows">'+ingredients.map(recipeIngredientRow).join('')+'</div><div class="toolbar"><button onclick="addRecipeIngredient()">+ Add ingredient</button><button class="soft" onclick="recipeQuickMeasure(25)">Quick add 25ml measure</button><button class="soft" onclick="recipeQuickMeasure(35)">Quick add 35ml measure</button></div><label>Notes</label><textarea id="recipeNotes">'+escM(r.notes||'')+'</textarea><button class="primary" style="width:100%;margin-top:14px" onclick="saveRecipeEditor(\''+(id||'')+'\')">Save recipe & recalculate</button></div></div>';
};
window.addRecipeIngredient=()=>{$m('recipeIngredientRows').insertAdjacentHTML('beforeend',recipeIngredientRow())};
window.recipeQuickMeasure=function(ml){addRecipeIngredient();const row=$m('recipeIngredientRows').lastElementChild;if(row){row.querySelector('.recipe-ing-qty').value=ml;row.querySelector('.recipe-ing-unit').value='ml'}};
window.saveRecipeEditor=async function(id){
 if(!manager())return msgM('Manager access required.');
 const name=val('recipeName').trim(),price=Number(val('recipePrice')),target=Number(val('recipeTarget')),vat=Number(val('recipeVat')),yieldQty=Number(val('recipeYield'));
 if(!name||!Number.isFinite(price)||price<0||!Number.isFinite(target)||target<0||target>=100||!Number.isFinite(vat)||vat<0||vat>100||!Number.isFinite(yieldQty)||yieldQty<=0)return msgM('Check the recipe name, yield, price, VAT and target GP.');
 const ingredients=[...document.querySelectorAll('.recipe-ingredient-row')].map((row,i)=>{const selected=row.querySelector('.recipe-ing-product').value,quantity=Number(row.querySelector('.recipe-ing-qty').value),unit=row.querySelector('.recipe-ing-unit').value;return {product_id:selected&&!selected.startsWith('sub:')?selected:null,sub_recipe_id:selected.startsWith('sub:')?selected.slice(4):null,quantity,unit,sort_order:i}}).filter(x=>x.product_id||x.sub_recipe_id);
 if(ingredients.some(x=>!Number.isFinite(x.quantity)||x.quantity<=0))return msgM('Every ingredient needs a valid quantity.');
 const recipe={name,category:val('recipeCategory'),recipe_type:val('recipeType'),venue_id:val('recipeVenue')||null,yield_quantity:yieldQty,yield_unit:val('recipeYieldUnit'),selling_price_inc_vat:price,vat_rate_percent:vat,target_gp_percent:target,notes:val('recipeNotes'),active:true};
 const {data,error}=await db.rpc('save_recipe_with_ingredients',{p_workspace_id:workspace,p_recipe_id:id||null,p_recipe:recipe,p_ingredients:ingredients});
 if(error)return msgM(error.message);closeModal();msgM('Recipe saved. Recalculating costs…');go('costing');
};
window.recipeWhatIf=function(id){
 const r=recipeData.find(x=>x.id===id),c=costMap.get(id);if(!r||!c)return;
 const suggested=c.costPerPortion===null?null:priceForGp(c.costPerPortion,r.vat_rate_percent,r.target_gp_percent,settings.rounding_increment);
 $m('modal').innerHTML='<div class="modal-bg"><div class="modal"><div class="modal-head"><h2>What-if price check</h2><button onclick="closeModal()">✕</button></div><p>'+escM(r.name)+'</p><label>Proposed selling price inc VAT (£)</label><input id="whatIfPrice" type="number" min="0" step=".01" value="'+Number(r.selling_price_inc_vat).toFixed(2)+'" oninput="updateRecipeWhatIf(\''+id+'\')"><div id="whatIfResult" class="notice"></div><p class="small muted">Suggested price to reach target GP: '+(suggested===null?'Cost data missing':moneyM(suggested))+'</p></div></div>';
 window.updateRecipeWhatIf(id);
};
window.updateRecipeWhatIf=function(id){
 const r=recipeData.find(x=>x.id===id),c=costMap.get(id),price=Number(val('whatIfPrice')),el=$m('whatIfResult');if(!r||!c||!el)return;
 if(c.costPerPortion===null||!Number.isFinite(price)||price<=0){el.textContent='Complete ingredient costs and enter a selling price.';return}
 const net=price/(1+Number(r.vat_rate_percent||20)/100),gp=(net-c.costPerPortion)/net*100;
 el.textContent='Estimated GP: '+gp.toFixed(1)+'% · '+(gp>=r.target_gp_percent?'At or above target':'Below target by '+(r.target_gp_percent-gp).toFixed(1)+' percentage points');
};
window.saveRecipeSettings=async function(){
 if(!manager())return msgM('Manager access required.');
 const threshold=Number(val('recipeThreshold')),measure=Number(val('recipeMeasure')),round=Number(val('recipeRounding'));
 if(!Number.isFinite(threshold)||threshold<=0||threshold>100||!Number.isFinite(measure)||measure<=0||measure>100||![.05,.1].includes(round))return msgM('Check the alert threshold, measure and rounding values.');
 const {error}=await db.from('recipe_settings').upsert({workspace_id:workspace,price_rise_threshold_percent:threshold,rounding_increment:round,default_measure_ml:measure,updated_by:user.id,updated_at:new Date().toISOString()},{onConflict:'workspace_id'});
 if(error)return msgM(error.message);msgM('Costing settings saved.');render();
};
window.resolveRecipeAlert=async function(id,status){
 if(!manager()||!['acknowledged','dismissed'].includes(status))return;
 const {error}=await db.from('recipe_price_alerts').update({status,resolved_by:user.id,resolved_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',id).eq('workspace_id',workspace);
 if(error)return msgM(error.message);msgM('Margin alert updated.');render();
};
window.exportMenuCosting=function(){
 const rows=[['Recipe','Category','Type','Portion cost ex VAT','Selling price inc VAT','GP %','Target GP %','Suggested price inc VAT','Missing costs']];
 recipeData.forEach(r=>{const c=costMap.get(r.id)||{};rows.push([r.name,r.category,r.recipe_type,c.costPerPortion??'',r.selling_price_inc_vat,c.gp??'',r.target_gp_percent,c.costPerPortion===null?'':priceForGp(c.costPerPortion,r.vat_rate_percent,r.target_gp_percent,settings.rounding_increment),(c.missing||[]).join('; ')])});
 const csv=rows.map(row=>row.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\n'),a=document.createElement('a'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.href=url;a.download='tavernstack-menu-costing-'+today()+'.csv';a.click();URL.revokeObjectURL(url);
};
})();
