(() => {
"use strict";
const C=window.ECC_CONFIG||{};
const configured=!!(window.supabase&&C.SUPABASE_URL?.startsWith("https://")&&C.SUPABASE_ANON_KEY);
const db=configured?window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id),BOOK="ecc_bookmarks_v1";
let article=null,sessionUser=null;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const message=(id,t,error=false)=>{const el=$(id);if(el){el.textContent=t;el.style.color=error?"#c92535":"#64748b"}};
function store(key,fallback=[]){try{const v=JSON.parse(localStorage.getItem(key)||"null");return Array.isArray(v)?v:fallback}catch{return fallback}}
function setStore(key,v){try{localStorage.setItem(key,JSON.stringify(v));return true}catch(e){message("message","브라우저 저장 공간을 사용할 수 없습니다.",true);return false}}
async function saved(){
 if(sessionUser){
  const {data,error}=await db.from("bookmarks").select("article_id").eq("user_id",sessionUser.id).eq("article_id",article.id).maybeSingle();
  if(!error)return !!data;
 }
 return store(BOOK).map(String).includes(String(article.id));
}
async function refreshEngagement(){
 const isSaved=await saved();
 $("bookmark").classList.toggle("on",isSaved);$("bookmark").textContent=isSaved?"★ 북마크 저장됨":"☆ 북마크";
 const [{data:countData,error},{data:mine,error:mineError}]=await Promise.all([
   db.rpc("ecc_article_like_count",{article_id_input:article.id}),
   sessionUser?db.from("article_likes").select("article_id").eq("article_id",article.id).eq("user_id",sessionUser.id).maybeSingle():Promise.resolve({data:null,error:null})
 ]);
 if(!error)$("likeCount").textContent=Number(countData||0).toLocaleString("ko-KR");
 $("like").classList.toggle("on",!!mine&&!mineError);$("like").textContent=mine&&!mineError?"♥ 공감 취소":"♡ 공감";
}
async function toggleBookmark(){
 const id=String(article.id);
 if(sessionUser){
  const {data:existing,error:readError}=await db.from("bookmarks").select("article_id").eq("user_id",sessionUser.id).eq("article_id",id).maybeSingle();
  if(readError){message("message","북마크 상태를 확인하지 못했습니다: "+readError.message,true);return}
  const result=existing
   ?await db.from("bookmarks").delete().eq("user_id",sessionUser.id).eq("article_id",id)
   :await db.from("bookmarks").insert({user_id:sessionUser.id,article_id:id});
  if(result.error){message("message","북마크 처리 실패: "+result.error.message,true);return}
  await refreshEngagement();message("message",existing?"북마크를 해제했습니다.":"계정에 북마크를 저장했습니다.");return;
 }
 let list=store(BOOK).map(String),has=list.includes(id);
 list=has?list.filter(x=>x!==id):[...list,id];
 if(setStore(BOOK,list)){await refreshEngagement();message("message",has?"북마크를 해제했습니다.":"이 브라우저에 북마크를 저장했습니다. 로그인하면 계정 동기화를 사용할 수 있습니다.")}
}
async function toggleLike(){
 if(!sessionUser){message("message","공감은 로그인 후 이용할 수 있습니다.");$("comment-auth").scrollIntoView({behavior:"smooth"});return}
 const {data:mine,error:readError}=await db.from("article_likes").select("article_id").eq("article_id",article.id).eq("user_id",sessionUser.id).maybeSingle();
 if(readError){message("message","공감 상태를 확인하지 못했습니다: "+readError.message,true);return}
 let result;
 if(mine)result=await db.from("article_likes").delete().eq("article_id",article.id).eq("user_id",sessionUser.id);
 else result=await db.from("article_likes").insert({article_id:article.id,user_id:sessionUser.id});
 if(result.error){message("message","공감 처리 실패: "+result.error.message,true);return}
 await refreshEngagement();message("message",mine?"공감을 취소했습니다.":"공감이 등록되었습니다.");
}
async function copyLink(){
 try{
  if(navigator.clipboard&&window.isSecureContext)await navigator.clipboard.writeText(location.href);
  else{const el=document.createElement("textarea");el.value=location.href;el.style.position="fixed";el.style.opacity="0";document.body.append(el);el.select();el.setSelectionRange(0,el.value.length);const ok=document.execCommand("copy");el.remove();if(!ok)throw Error("복사 명령이 거부되었습니다.");}
  message("message","기사 링크를 복사했습니다.");
 }catch(e){message("message","자동 복사에 실패했습니다. 주소창에서 링크를 복사해 주세요.",true)}
}
async function share(){
 if(navigator.share){try{await navigator.share({title:article.title,text:article.summary||article.title,url:location.href});message("message","공유 창을 열었습니다.");return}catch(e){if(e.name==="AbortError")return}}
 await copyLink();
}
async function migrateLocalBookmarks(){
 if(!sessionUser)return;
 const ids=store(BOOK).map(String);
 if(!ids.length)return;
 let failed=false;
 for(const id of ids){
  const {error}=await db.from("bookmarks").insert({user_id:sessionUser.id,article_id:id});
  if(error&&error.code!=="23505"){failed=true;console.warn("Bookmark sync:",error.message)}
 }
 if(!failed){try{localStorage.removeItem(BOOK)}catch{}}
}
async function authPanel(){
 const {data:{session}}=await db.auth.getSession();sessionUser=session?.user||null;
 if(sessionUser){
  await migrateLocalBookmarks();
  $("comment-auth").innerHTML=`<p class="status">${esc(sessionUser.email||"로그인 사용자")} 계정으로 이용 중입니다. <button type="button" id="comment-logout" class="light">로그아웃</button></p>`;
  const commentForm=$("comment-form"),logoutButton=$("comment-logout");if(commentForm)commentForm.hidden=false;if(logoutButton)logoutButton.onclick=async()=>{await db.auth.signOut();location.reload()};
 }else{
  $("comment-auth").innerHTML=`<div class="auth-inline"><p>공감과 댓글은 로그인 후 이용할 수 있습니다.</p><form id="reader-login"><input id="reader-email" type="email" placeholder="이메일" required><input id="reader-password" type="password" placeholder="비밀번호" required minlength="6><button>로그인</button><button type="button" id="reader-signup" class="light">회원가입</button></form></div>`;
  const loginForm=$("reader-login"),signupButton=$("reader-signup");
  if(loginForm)loginForm.onsubmit=async e=>{e.preventDefault();const email=$("reader-email")?.value?.trim()||"",password=$("reader-password")?.value||"";const {error}=await db.auth.signInWithPassword({email,password});message("comment-message",error?"로그인 실패: "+error.message:"로그인되었습니다.",!!error);if(!error)location.reload()};
  if(signupButton)signupButton.onclick=async()=>{const email=$("reader-email")?.value?.trim()||"",password=$("reader-password")?.value||"";const {error}=await db.auth.signUp({email,password});message("comment-message",error?"회원가입 실패: "+error.message:"가입 요청을 보냈습니다. 이메일 인증이 설정되어 있다면 메일함을 확인해 주세요.",!!error)};
 }
}
async function loadComments(){
 const {data,error}=await db.from("article_comments").select("id,body,created_at").eq("article_id",article.id).eq("status","approved").order("created_at",{ascending:false}).limit(100);
 if(error){$("comment-list").textContent="댓글을 불러오지 못했습니다: "+error.message;return}
 $("comment-list").innerHTML=(data||[]).map(c=>`<article class="comment"><b>ECC 독자</b><p>${esc(c.body)}</p><small>${new Date(c.created_at).toLocaleString("ko-KR")}</small></article>`).join("")||'<p class="status">아직 공개된 댓글이 없습니다.</p>';
}
async function sendComment(e){
 e.preventDefault();if(!sessionUser){message("comment-message","로그인 후 댓글을 작성할 수 있습니다.",true);return}
 const body=$("comment-body").value.trim();if(!body)return;
 const {error}=await db.from("article_comments").insert({article_id:article.id,user_id:sessionUser.id,body,status:"pending"});
 if(error){message("comment-message","댓글 등록 실패: "+error.message,true);return}
 $("comment-body").value="";message("comment-message","댓글이 접수되었습니다. 관리자 검토 후 공개됩니다."); 
}
async function loadRelated(){
 const {data}=await db.from("articles").select("id,title,category").eq("status","published").eq("category",article.category).neq("id",article.id).order("created_at",{ascending:false}).limit(4);
 if(data?.length){$("related").hidden=false;$("relatedList").innerHTML=data.map(x=>`<a href="article.html?id=${encodeURIComponent(x.id)}">[${esc(x.category)}] ${esc(x.title)}　›</a>`).join("")}
}
async function init(){
 const id=new URLSearchParams(location.search).get("id");
 if(!db||!id){$("content").textContent="기사 주소 또는 Supabase 설정을 확인해 주세요.";return}
 const {data:a,error}=await db.from("articles").select("*").eq("id",id).eq("status","published").single();
 if(error||!a){$("content").textContent="기사를 불러오지 못했습니다: "+(error?.message||"주소를 확인해 주세요.");return}
 article=a;
 $("content").innerHTML=`<small class="cat">${esc(a.category)}</small><h1>${esc(a.title)}</h1><p class="summary">${esc(a.summary||"")}</p><div class="meta">${esc(a.author_name||"전자중앙통신")} · ${new Date(a.created_at).toLocaleString("ko-KR")} · 조회 ${(Number(a.views||0)+1).toLocaleString("ko-KR")}</div>${a.cover_url?`<img class="cover" src="${esc(a.cover_url)}" alt="">`:""}<div class="body">${esc(a.body||"")}</div>`;
 document.title=a.title+" | 전자중앙통신";$("actions").hidden=false;
 await db.rpc("increment_article_views",{article_id_input:id});
 await authPanel();await refreshEngagement();await loadComments();await loadRelated();
 const bind=(id,handler,event="onclick")=>{const el=$(id);if(el)el[event]=handler};bind("bookmark",toggleBookmark);bind("like",toggleLike);bind("share",share);bind("copy",copyLink);bind("comment-form",sendComment,"onsubmit");
}
document.addEventListener("DOMContentLoaded",()=>{if(db)init().catch(e=>{console.error(e);message("message","페이지를 준비하는 중 오류가 발생했습니다: "+e.message,true)})});
})();