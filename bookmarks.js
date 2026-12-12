(() => {
const C=window.ECC_CONFIG||{},ready=!!(window.supabase&&C.SUPABASE_URL?.startsWith("https://")&&C.SUPABASE_ANON_KEY&&!C.SUPABASE_ANON_KEY.includes("YOUR_")),db=ready?supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY):null;
const KEY="ecc_bookmarks_v1",$=id=>document.getElementById(id),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ids=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return []}};
async function load(){const saved=ids();if(!saved.length){$("saved").textContent="아직 북마크한 기사가 없습니다.";return}if(!db){$("saved").textContent="Supabase 연결 설정을 확인해 주세요.";return}
const {data,error}=await db.from("articles").select("id,title,summary,category,cover_url,author_name,created_at").in("id",saved).eq("status","published");
if(error){$("saved").textContent="기사를 불러오지 못했습니다: "+error.message;return}
const rows=data||[];const ordered=saved.map(id=>rows.find(x=>x.id===id)).filter(Boolean);
$("saved").innerHTML=ordered.map(a=>`<article class="item"><div class="thumb">${a.cover_url?`<img src="${esc(a.cover_url)}" alt="">`:"ECC"}</div><div><small class="cat">${esc(a.category)}</small><h3><a href="article.html?id=${encodeURIComponent(a.id)}">${esc(a.title)}</a></h3><div class="meta">${esc(a.author_name||"전자중앙통신")} · ${new Date(a.created_at).toLocaleDateString("ko-KR")}</div></div><button class="remove" data-id="${a.id}">삭제</button></article>`).join("")||"저장된 공개 기사가 없습니다.";
document.querySelectorAll("[data-id]").forEach(b=>b.onclick=()=>{localStorage.setItem(KEY,JSON.stringify(ids().filter(x=>x!==b.dataset.id)));load()});
}
document.addEventListener("DOMContentLoaded",load);
})();