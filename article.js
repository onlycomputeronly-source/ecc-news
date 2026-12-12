(() => {
const C=window.ECC_CONFIG||{},ready=!!(window.supabase&&C.SUPABASE_URL?.startsWith("https://")&&C.SUPABASE_ANON_KEY&&!C.SUPABASE_ANON_KEY.includes("YOUR_")),db=ready?supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const BOOK="ecc_bookmarks_v1",LIKES="ecc_local_likes_v1";let article=null;
const get=(k)=>{try{return JSON.parse(localStorage.getItem(k)||"[]")}catch{return []}},put=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
function bookmark(){let ids=get(BOOK);return ids.includes(article.id)}
function setBookmark(){let ids=get(BOOK);ids=bookmark()?ids.filter(x=>x!==article.id):[...ids,article.id];put(BOOK,ids);$("bookmark").classList.toggle("on",ids.includes(article.id));$("bookmark").textContent=ids.includes(article.id)?"★ 북마크 저장됨":"☆ 북마크"}
function likeCount(){const v=get(LIKES).find(x=>x.id===article.id);return v?.count||0}
function setLike(){let all=get(LIKES),x=all.find(x=>x.id===article.id);if(x)x.count++;else all.push({id:article.id,count:1});put(LIKES,all);$("likeCount").textContent=likeCount();$("like").classList.add("on");$("message").textContent="이 기기에 공감이 기록됐습니다."}
async function share(){if(navigator.share){try{await navigator.share({title:article.title,url:location.href})}catch{}}else copy()}
async function copy(){try{await navigator.clipboard.writeText(location.href);$("message").textContent="기사 링크를 복사했습니다."}catch{$("message").textContent="주소창의 링크를 직접 복사해 주세요."}}
async function load(){
 const id=new URLSearchParams(location.search).get("id");if(!db||!id){$("content").textContent="데이터베이스 연결 또는 기사 주소를 확인해 주세요.";return}
 const {data:a,error}=await db.from("articles").select("*").eq("id",id).eq("status","published").single();
 if(error||!a){$("content").textContent="기사를 찾을 수 없습니다.";return}article=a;
 try{await db.rpc("increment_article_views",{article_id_input:id})}catch(e){console.warn("조회수 업데이트 실패",e)}
 document.title=a.title+" | 전자중앙통신";
 $("content").innerHTML=`<small class="cat">${esc(a.category)}</small><h1>${esc(a.title)}</h1><p class="summary">${esc(a.summary||"")}</p><div class="meta">${esc(a.author_name||"전자중앙통신")} · ${new Date(a.created_at).toLocaleString("ko-KR")} · 조회 ${(Number(a.views||0)+1).toLocaleString("ko-KR")}</div>${a.cover_url?`<img class="cover" src="${esc(a.cover_url)}" alt="">`:""}<div class="body">${esc(a.body)}</div>`;
 $("actions").hidden=false;$("bookmark").onclick=setBookmark;$("bookmark").classList.toggle("on",bookmark());$("bookmark").textContent=bookmark()?"★ 북마크 저장됨":"☆ 북마크";
 $("likeCount").textContent=likeCount();$("like").onclick=setLike;$("share").onclick=share;$("copy").onclick=copy;
 const {data:related}=await db.from("articles").select("id,title,category").eq("status","published").eq("category",a.category).neq("id",a.id).order("created_at",{ascending:false}).limit(4);
 if(related?.length){$("related").hidden=false;$("relatedList").innerHTML=related.map(x=>`<a href="article.html?id=${encodeURIComponent(x.id)}">[${esc(x.category)}] ${esc(x.title)}　›</a>`).join("")}
}
document.addEventListener("DOMContentLoaded",load);
})();