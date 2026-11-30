(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.BookmarkQuick=factory();})(globalThis,function(){
 'use strict';
 // 首頁只放可安全開啟的 HTTP(S) 收藏；quickOrder 未列入的項目維持原相對順序。
 function orderedFavorites(entries,favorites,order=[]){const ids=new Set(favorites),rank=new Map(order.map((id,index)=>[id,index]));return entries.filter(e=>{try{const url=new URL(e.url);return ids.has(e.id)&&['http:','https:'].includes(url.protocol)&&!url.username&&!url.password;}catch{return false;}}).sort((a,b)=>(rank.get(a.id)??order.length)-(rank.get(b.id)??order.length));}
 function moveQuick(entries,favorites,changes,id,direction,scope){const order=orderedFavorites(entries,favorites,changes.quickOrder).map(e=>e.id),index=order.indexOf(id),allowed=scope?new Set(scope):null;if(index<0||![-1,1].includes(direction)||(allowed&&!allowed.has(id)))throw new Error('無效的常用入口排序。');let target=index+direction;while(target>=0&&target<order.length&&allowed&&!allowed.has(order[target]))target+=direction;if(target<0||target>=order.length)return changes;[order[index],order[target]]=[order[target],order[index]];return {...changes,quickOrder:order};}
 return {orderedFavorites,moveQuick};
});
