/* BAR STOCK AI — Supplier directory
 * Uses verified public.suppliers, products and stock_orders tables.
 * Workspace RLS remains the authority for every read and write.
 */
let supplierRecords=[];
let supplierProductLinks=[];
let supplierOrderLinks=[];

async function renderSuppliers(){
 const [suppliers,productsForSuppliers,ordersForSuppliers]=await Promise.all([
  db.from("suppliers").select("id,name,contact_name,email,phone,notes,created_at").eq("workspace_id",workspaceId).order("name"),
  db.from("products").select("id,name,supplier_id").eq("workspace_id",workspaceId).eq("active",true),
  db.from("stock_orders").select("id,supplier_id,status,order_date").eq("workspace_id",workspaceId)
 ]);
 if(suppliers.error||productsForSuppliers.error||ordersForSuppliers.error)
  return '<div class="notice error">Could not load supplier records: '+esc(suppliers.error?.message||productsForSuppliers.error?.message||ordersForSuppliers.error?.message)+'</div>';
 supplierRecords=suppliers.data||[];
 supplierProductLinks=productsForSuppliers.data||[];
 supplierOrderLinks=ordersForSuppliers.data||[];
 const cards=supplierRecords.map(s=>{
  const linkedProducts=supplierProductLinks.filter(p=>p.supplier_id===s.id);
  const linkedOrders=supplierOrderLinks.filter(o=>o.supplier_id===s.id);
  const activeOrders=linkedOrders.filter(o=>!["received","cancelled"].includes(o.status));
  return '<article class="card supplier-card" data-search="'+esc([s.name,s.contact_name,s.email,s.phone,s.notes].join(" ").toLowerCase())+'">'+
   '<div class="section-head"><div><div class="eyebrow">SUPPLIER</div><h2>'+esc(s.name)+'</h2></div><button onclick="editSupplier(\''+s.id+'\')">Edit</button></div>'+
   (s.contact_name?'<p class="muted small">'+esc(s.contact_name)+'</p>':'')+
   '<div class="supplier-contact">'+(s.email?'<a href="mailto:'+esc(s.email)+'">'+esc(s.email)+'</a>':'')+(s.phone?'<a href="tel:'+esc(s.phone)+'">'+esc(s.phone)+'</a>':'')+'</div>'+
   '<p class="muted small">'+esc(s.notes||"No notes saved")+'</p>'+
   '<div class="supplier-meta"><span class="pill">'+linkedProducts.length+' products</span><span class="pill">'+linkedOrders.length+' orders</span>'+(activeOrders.length?'<span class="pill gold">'+activeOrders.length+' active</span>':'')+'</div>'+
   '<div class="actions"><button onclick="editSupplier(\''+s.id+'\')">Edit details</button>'+(linkedProducts.length||linkedOrders.length?'<button disabled title="Remove product and order links first">Linked records</button>':'<button class="danger" onclick="deleteSupplier(\''+s.id+'\')">Delete</button>')+'</div></article>';
 }).join("");
 return '<div class="section-head"><div><h2>Supplier directory</h2><p class="muted small">Keep supplier contacts and purchasing relationships in one place.</p></div><button class="primary" onclick="newSupplier()">+ Add supplier</button></div>'+
 '<div class="toolbar"><input id="supplierSearch" placeholder="Search suppliers, contacts or notes..." oninput="filterSuppliers()"><span class="pill">'+supplierRecords.length+' suppliers</span></div>'+
 '<div id="supplierFormHost"></div>'+
 '<div id="supplierCards" class="grid two">'+(cards||'<div class="card empty">No suppliers added yet. Add your first supplier to start building the directory.</div>')+'</div>'+
 '<div class="notice" style="margin-top:16px">Supplier contacts are shared within this workspace. Keep account passwords, payment card details and other sensitive credentials out of supplier notes.</div>';
}
function filterSuppliers(){
 const q=($("supplierSearch")?.value||"").trim().toLowerCase();
 document.querySelectorAll("#supplierCards .supplier-card").forEach(card=>card.style.display=card.dataset.search.includes(q)?"":"none");
}
function newSupplier(){showSupplierForm(null)}
function editSupplier(id){const supplier=supplierRecords.find(s=>s.id===id);if(supplier)showSupplierForm(supplier)}
function showSupplierForm(s){
 const editing=!!s;
 $("supplierFormHost").innerHTML='<div class="card" id="supplierEditor"><div class="section-head"><h2>'+(editing?'Edit supplier':'Add supplier')+'</h2><button onclick="closeSupplierForm()">Close</button></div>'+
 '<label>Supplier name</label><input id="supplierName" maxlength="120" value="'+esc(s?.name||'')+'" placeholder="Company or supplier name">'+
 '<label>Contact name</label><input id="supplierContact" maxlength="120" value="'+esc(s?.contact_name||'')+'" placeholder="Main contact">'+
 '<div class="grid two"><div><label>Email</label><input id="supplierEmail" type="email" maxlength="254" value="'+esc(s?.email||'')+'" placeholder="orders@example.com"></div><div><label>Telephone</label><input id="supplierPhone" type="tel" maxlength="40" value="'+esc(s?.phone||'')+'" placeholder="Supplier phone number"></div></div>'+
 '<label>Notes</label><textarea id="supplierNotes" rows="3" maxlength="2000" placeholder="Ordering days, account reference (non-sensitive), delivery notes...">'+esc(s?.notes||'')+'</textarea>'+
 '<div class="actions"><button class="primary" onclick="saveSupplier('+(editing?"'"+s.id+"'":"null")+')">'+(editing?'Save changes':'Save supplier')+'</button><button onclick="closeSupplierForm()">Cancel</button></div></div>';
 $("supplierEditor").scrollIntoView({behavior:"smooth",block:"start"});
}
function closeSupplierForm(){if($("supplierFormHost"))$("supplierFormHost").innerHTML=""}
async function saveSupplier(id){
 const name=$("supplierName")?.value.trim();
 const email=$("supplierEmail")?.value.trim()||null;
 if(!name)return toast("Enter a supplier name");
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return toast("Enter a valid supplier email address");
 const payload={workspace_id:workspaceId,name,contact_name:$("supplierContact").value.trim()||null,email,phone:$("supplierPhone").value.trim()||null,notes:$("supplierNotes").value.trim()||null};
 const result=id
  ?await db.from("suppliers").update(payload).eq("id",id).eq("workspace_id",workspaceId)
  :await db.from("suppliers").insert(payload);
 if(result.error)return toast("Supplier could not be saved: "+result.error.message);
 await recordAudit(id?"supplier_updated":"supplier_created","supplier",id||null,{name});
 toast(id?"Supplier details updated":"Supplier added");
 await go("suppliers");
}
async function deleteSupplier(id){
 const supplier=supplierRecords.find(s=>s.id===id);
 if(!supplier)return;
 const [p,o]=await Promise.all([
  db.from("products").select("id",{count:"exact",head:true}).eq("workspace_id",workspaceId).eq("supplier_id",id),
  db.from("stock_orders").select("id",{count:"exact",head:true}).eq("workspace_id",workspaceId).eq("supplier_id",id)
 ]);
 if(p.error||o.error)return toast("Could not check supplier links: "+(p.error?.message||o.error?.message));
 if((p.count||0)+(o.count||0)>0)return toast("This supplier is linked to products or orders. Remove those links before deleting it.");
 if(!confirm("Delete supplier "+supplier.name+"? This cannot be undone."))return;
 const {error}=await db.from("suppliers").delete().eq("id",id).eq("workspace_id",workspaceId);
 if(error)return toast("Supplier could not be deleted: "+error.message);
 await recordAudit("supplier_deleted","supplier",id,{name:supplier.name});
 toast("Supplier deleted");await go("suppliers");
}
