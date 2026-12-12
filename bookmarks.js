(() => {
"use strict";
const C=window.ECC_CONFIG||{},db=window.supabase?.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY);
const KEY="ecc_bookmarks_v1",$=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function localIds(){try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v.map(String):[]}catch{return []}}
async function auth(){
 const {data:{session}}=await db.auth.getSession();
 if(session){$("bookmark-auth").innerHTML=`<p>${esc(session.user.email)} · 계정 동기화 사용 중 <button id="bookmark-logout">로그아웃</button></p>`;$("bookmark-logout").onclick=async()=>{await db.auth.signOut();load()};return session.user}
 $("bookmark-auth").innerHTML=`<div class="authbox"><b>계정 북마크 동기화</b><p>로그인하면 다른 기기에서도 저장한 기사를 볼 수 있습니다. 로그인하지 않아도 이 브라우저의 북마크는 확인할 수 있습니다.</p><form id="bookmark-login"><input id="bm-email" type="email" placeholder="이메일" required><input id="bm-password" type="password" placeholder="비밀번호" required><button>로그인</button></form><small id="bm-message"></small></div>`;
 $("bookmark-login").onsubmit=async e=>{e.preventDefault();const {error}=await db.auth.signInWithPassword({email:$("bm-email").value.trim(),password:$("bm-password").value});$("bm-message").textContent=error?error.message:"로그인되었습니다.";if(!error)load()};
 return null;
}
async function load(){
 if(!db){$("saved").textContent="Supabase 연결 설정을 확인해 주세요.";return}
 const user=await auth();let ids=[];
 if(user){
  const local=localIds();let syncFailed=false;
  for(const articleId of local){const {error:syncError}=await db.from("bookmarks").insert({user_id:user.id,article_id:articleId});if(syncError&&syncError.code!=="23505"){syncFailed=true;console.warn("Bookmark sync:",syncError.message)}}
  if(!syncFailed){try{localStorage.removeItem(KEY)}catch{}}
  const {data,error}=await db.from("bookmarks").select("article_id,created_at").eq("user_id",user.id).order("created_at",{ascending:false});
  if(error){$("saved").textContent="계정 북마크를 불러오지 못했습니다: "+error.message;return}
  ids=(data||[]).map(x=>String(x.article_id));
 }else ids=localIds();
 if(!ids.length){$("saved").textContent="아직 북마크한 기사가 없습니다.";return}
 const {data,error}=await db.from("articles").select("id,title,summary,category,cover_url,author_name,created_at").in("id",ids).eq("status","published");
 if(error){$("saved").textContent="기사를 불러오지 못했습니다: "+error.message;return}
 const rows=data||[],ordered=ids.map(id=>rows.find(x=>String(x.id)===id)).filter(Boolean);
 $("saved").innerHTML=ordered.map(a=>`<article class="item"><div class="thumb">${a.cover_url?`<img src="${esc(a.cover_url)}" alt="">`:"ECC"}</div><div><small class="cat">${esc(a.category)}</small><h3><a href="article.html?id=${encodeURIComponent(a.id)}">${esc(a.title)}</a></h3><div class="meta">${esc(a.author_name||"전자중앙통신")} · ${new Date(a.created_at).toLocaleDateString("ko-KR")}</div></div><button class="remove" data-id="${a.id}">삭제</button></article>`).join("")||"저장된 공개 기사가 없습니다.";
 $("saved").querySelectorAll("[data-id]").forEach(b=>b.onclick=async()=>{
  if(user){const {error}=await db.from("bookmarks").delete().eq("user_id",user.id).eq("article_id",b.dataset.id);if(error){$("saved").textContent="삭제 실패: "+error.message;return}}
  else localStorage.setItem(KEY,JSON.stringify(localIds().filter(id=>id!==b.dataset.id)));
  load();
 });
}
document.addEventListener("DOMContentLoaded",()=>load().catch(e=>{$("saved").textContent="북마크 페이지 오류: "+e.message}));
})();