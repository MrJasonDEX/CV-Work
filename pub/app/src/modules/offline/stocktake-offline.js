const DB_NAME="tavernstack-offline-stocktakes";
let dbPromise;
export async function offlineStocktakeDb(){
 if(dbPromise)return dbPromise;
 dbPromise=(async()=>{if(!window.Dexie)throw new Error("Offline storage is not available. Reconnect and reload TavernStack.");const db=new window.Dexie(DB_NAME);db.version(1).stores({snapshots:"stocktake_id,saved_at",pending_counts:"[stocktake_id+product_id],stocktake_id,updated_at"});await db.open();return db;})();
 return dbPromise;
}
export async function cacheStocktake(head,lines){const db=await offlineStocktakeDb();await db.snapshots.put({stocktake_id:head.id,head,lines,saved_at:new Date().toISOString()});}
export async function getCachedStocktake(id){const db=await offlineStocktakeDb();return db.snapshots.get(id);}
export async function queueOfflineCount(stocktakeId,productId,quantity){const db=await offlineStocktakeDb();await db.pending_counts.put({stocktake_id:stocktakeId,product_id:productId,quantity:Number(quantity),updated_at:new Date().toISOString()});}
export async function getPendingCounts(stocktakeId){const db=await offlineStocktakeDb();return db.pending_counts.where("stocktake_id").equals(stocktakeId).toArray();}
export async function clearPendingCount(stocktakeId,productId){const db=await offlineStocktakeDb();return db.pending_counts.delete([stocktakeId,productId]);}

export async function listCachedStocktakes(companyId,venueId){const db=await offlineStocktakeDb();const rows=await db.snapshots.toArray();return rows.filter(x=>x.head?.company_id===companyId&&x.head?.venue_id===venueId).map(x=>({...x.head,offline_cached:true})).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));}

export async function clearOfflineStocktakeData(){
 if(!window.Dexie)return;
 if(dbPromise){try{const db=await dbPromise;db.close();}catch{}dbPromise=undefined;}
 await window.Dexie.delete(DB_NAME);
}
