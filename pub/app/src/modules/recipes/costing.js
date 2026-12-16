export const RECIPE_UNITS = ["ml","cl","l","g","kg","each","pint","measure"];
const unitInfo = (unit, measureMl=25) => {
  if(unit==="ml")return {base:"ml",factor:1};
  if(unit==="cl")return {base:"ml",factor:10};
  if(unit==="l")return {base:"ml",factor:1000};
  if(unit==="g")return {base:"g",factor:1};
  if(unit==="kg")return {base:"g",factor:1000};
  if(unit==="each")return {base:"each",factor:1};
  if(unit==="pint")return {base:"ml",factor:568.26125};
  if(unit==="measure")return {base:"ml",factor:Number(measureMl)||25};
  return null;
};
export function calculateRecipeCost(recipeId,recipes,ingredients,products,measureMl=25,override=null,stack=[]) {
  if(stack.includes(recipeId))return {totalCost:null,missing:["Circular sub-recipe reference"]};
  const recipe=recipes.get(recipeId);
  if(!recipe)return {totalCost:null,missing:["Sub-recipe unavailable"]};
  const rows=ingredients.get(recipeId)||[];
  if(!rows.length)return {totalCost:null,missing:["Add at least one ingredient"]};
  let totalCost=0;const missing=[];
  for(const line of rows){
    if(line.sub_recipe_id){
      const sub=recipes.get(line.sub_recipe_id);
      const result=calculateRecipeCost(line.sub_recipe_id,recipes,ingredients,products,measureMl,override,[...stack,recipeId]);
      if(result.totalCost===null){missing.push(...result.missing);continue;}
      if(line.unit!=="each"){missing.push((sub?.name||"Sub-recipe")+" must be measured in each");continue;}
      totalCost+=(result.totalCost/Math.max(Number(sub.yield_quantity)||1,0.001))*Number(line.quantity);
      continue;
    }
    const product=products.get(line.stock_product_id);
    if(!product){missing.push("Stock product unavailable");continue;}
    const cost=override?.productId===product.id?Number(override.cost):Number(product.cost_price_ex_vat);
    const measure=unitInfo(line.unit,measureMl);
    if(!Number.isFinite(cost)||cost<=0){missing.push(product.name+" · cost missing");continue;}
    if(!measure||!product.recipe_base_unit||!product.recipe_base_quantity){missing.push(product.name+" · set stock unit conversion");continue;}
    if(measure.base!==product.recipe_base_unit){missing.push(product.name+" · ingredient unit does not match "+product.recipe_base_unit);continue;}
    totalCost+=(cost/Number(product.recipe_base_quantity))*(Number(line.quantity)*measure.factor);
  }
  const unique=[...new Set(missing)];
  return {totalCost:unique.length?null:totalCost,missing:unique};
}
export function calculateRecipeMetrics(recipe,recipes,ingredients,products,measureMl=25,override=null){
  const cost=calculateRecipeCost(recipe.id,recipes,ingredients,products,measureMl,override);
  const yieldQuantity=Math.max(Number(recipe.yield_quantity)||1,0.001);
  const costPerPortion=cost.totalCost===null?null:cost.totalCost/yieldQuantity;
  const netPrice=Number(recipe.selling_price_inc_vat)/(1+Number(recipe.vat_rate||0)/100);
  const gpPounds=costPerPortion===null?null:netPrice-costPerPortion;
  const gpPercent=gpPounds===null||netPrice<=0?null:gpPounds/netPrice*100;
  const target=Number(recipe.target_gp_percent??70);
  const suggested=costPerPortion===null||target>=100?null:Math.ceil((costPerPortion/(1-target/100)*(1+Number(recipe.vat_rate||0)/100))*20)/20;
  return {totalCost:cost.totalCost,costPerPortion,gpPounds,gpPercent,target,belowTarget:gpPercent!==null&&gpPercent<target,suggestedPriceIncVat:suggested,missing:cost.missing};
}
