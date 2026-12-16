const normalise = value => String(value ?? "").replace(/^\uFEFF/,"").trim().toLowerCase().replace(/[\s_-]+/g," ").replace(/[^a-z0-9 ]/g,"");
export function parseCsv(source) {
  const text=String(source??"").replace(/^\uFEFF/,"");
  const rows=[];let row=[],cell="",quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i],next=text[i+1];
    if(quoted){if(ch==='"'&&next==='"'){cell+='"';i++;}else if(ch==='"')quoted=false;else cell+=ch;continue;}
    if(ch==='"'&&cell===""){quoted=true;continue;}
    if(ch===","){row.push(cell.trim());cell="";continue;}
    if(ch==="\n"||ch==="\r"){if(ch==="\r"&&next==="\n")i++;row.push(cell.trim());if(row.some(v=>v!==""))rows.push(row);row=[];cell="";continue;}
    cell+=ch;
  }
  if(quoted)throw new Error("The CSV contains an opening quote with no matching closing quote.");
  if(cell!==""||row.length){row.push(cell.trim());if(row.some(v=>v!==""))rows.push(row);}
  if(rows.length<2)throw new Error("Add a header row and at least one data row.");
  const headers=rows.shift().map((h,i)=>h||"Column "+(i+1));
  return {headers,rows:rows.map(values=>Object.fromEntries(headers.map((h,i)=>[h,values[i]??""])))};
}
export function suggestMapping(headers,fields){
  const result={};
  for(const field of fields){
    const aliases=[field.key,...(field.aliases||[])].map(normalise);
    result[field.key]=headers.find(h=>aliases.includes(normalise(h)))||"";
  }
  return result;
}
export function validateMappedRows(rows,fields,mapping,type){
  return rows.map((row,index)=>{
    const value=key=>String(row[mapping[key]]??"").trim();
    const errors=[];
    for(const f of fields)if(f.required&&!value(f.key))errors.push(f.label+" is required");
    const numberKeys=type==="stock"?["cost_price_ex_vat","selling_price_inc_vat","vat_rate","quantity","reorder_level","recipe_base_quantity"]:type==="prices"?["unit_cost_ex_vat","vat_rate","minimum_quantity","lead_days"]:type==="sales"?["quantity","gross_sales","vat_rate"]:[];
    for(const key of numberKeys){const raw=value(key);if(raw!==""&&(!Number.isFinite(Number(raw))||Number(raw)<0))errors.push(key.replaceAll("_"," ")+" must be zero or more");}if(type==="sales"&&value("quantity")!==""&&Number(value("quantity"))<=0)errors.push("Quantity sold must be greater than zero");
    if(type==="prices"&&(!value("supplier_name")||!value("product_name")))errors.push("Supplier name and product name are required");
    return {row,index:index+2,values:Object.fromEntries(fields.map(f=>[f.key,value(f.key)])),errors};
  });
}
export const CSV_FIELDS={
 stock:[{key:"name",label:"Product name",required:true,aliases:["product","item","description"]},{key:"category",label:"Category",aliases:["group"]},{key:"sku",label:"SKU / barcode",aliases:["barcode","ean","product code"]},{key:"unit",label:"Stock unit",aliases:["unit of measure","uom"]},{key:"supplier_name",label:"Supplier name",aliases:["supplier"]},{key:"cost_price_ex_vat",label:"Cost ex VAT",aliases:["cost","unit cost","purchase price"]},{key:"selling_price_inc_vat",label:"Selling inc VAT",aliases:["selling price","retail price"]},{key:"vat_rate",label:"VAT rate",aliases:["vat"]},{key:"recipe_base_quantity",label:"Recipe pack size",aliases:["pack size","base quantity"]},{key:"recipe_base_unit",label:"Recipe base unit",aliases:["base unit"]},{key:"quantity",label:"Opening quantity",aliases:["stock","on hand","opening stock"]},{key:"reorder_level",label:"Reorder level",aliases:["par level","par","minimum stock"]}],
 suppliers:[{key:"name",label:"Supplier name",required:true,aliases:["supplier","company"]},{key:"contact_name",label:"Contact name"},{key:"contact_email",label:"Contact email",aliases:["email"]},{key:"contact_phone",label:"Contact phone",aliases:["phone","telephone"]},{key:"account_number",label:"Account number",aliases:["account","customer number"]},{key:"ordering_method",label:"Ordering method",aliases:["method"]},{key:"ordering_email",label:"Ordering email"},{key:"ordering_phone",label:"Ordering phone"},{key:"ordering_url",label:"Portal URL",aliases:["website","portal"]},{key:"delivery_days",label:"Delivery days"},{key:"minimum_order_value",label:"Minimum order value",aliases:["minimum order"]}],
 sales:[{key:"item_name",label:"Till item name",required:true,aliases:["item","product","description","menu item"]},{key:"item_code",label:"Till item code",aliases:["sku","plu","code"]},{key:"quantity",label:"Quantity sold",required:true,aliases:["qty","sold quantity"]},{key:"gross_sales",label:"Sales value inc VAT",required:true,aliases:["gross","total","amount","sales","line total"]},{key:"vat_rate",label:"VAT rate",aliases:["vat"]},{key:"sold_at",label:"Sold date/time",aliases:["date","timestamp","transaction date"]}],
 prices:[{key:"supplier_name",label:"Supplier name",required:true,aliases:["supplier"]},{key:"product_name",label:"Product name",required:true,aliases:["product","item"]},{key:"supplier_product_code",label:"Supplier product code",aliases:["product code","code"]},{key:"pack_description",label:"Pack description",aliases:["pack","size"]},{key:"unit_cost_ex_vat",label:"Unit cost ex VAT",required:true,aliases:["cost","price","unit cost"]},{key:"vat_rate",label:"VAT rate",aliases:["vat"]},{key:"minimum_quantity",label:"Minimum quantity",aliases:["minimum order quantity"]},{key:"lead_days",label:"Lead time days",aliases:["lead time"]}]
};
export const CSV_TEMPLATES={
 stock:"name,category,sku,unit,supplier_name,cost_price_ex_vat,selling_price_inc_vat,vat_rate,recipe_base_quantity,recipe_base_unit,quantity,reorder_level\nTennents Lager 50L,Lager,,keg,,0,0,20,50000,ml,0,2",
 sales:"item_name,item_code,quantity,gross_sales,vat_rate,sold_at\nGin and tonic,DRINK-001,1,6.50,20,2026-12-16 19:30:00",
 suppliers:"name,contact_name,contact_email,contact_phone,account_number,ordering_method,ordering_email,ordering_phone,ordering_url,delivery_days,minimum_order_value\nBooker Wholesale,,,,,email,,,,Monday;Thursday,150",
 prices:"supplier_name,product_name,supplier_product_code,pack_description,unit_cost_ex_vat,vat_rate,minimum_quantity,lead_days\nBooker Wholesale,Tennents Lager 50L,,50L keg,95.00,20,1,2"
};
