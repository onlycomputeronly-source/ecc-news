(() => {
const C=window.ECC_CONFIG||{};
const ready=!!(window.supabase && C.SUPABASE_URL?.startsWith("https://") && C.SUPABASE_ANON_KEY && !C.SUPABASE_ANON_KEY.includes("YOUR_"));
const db=ready?supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=s=>s?new Date(s).toLocaleString("ko-KR",{dateStyle:"medium",timeStyle:"short"}):"";
const BOOK_KEY="ecc_bookmarks_v1";
let articles=[],page=1;const PAGE_SIZE=6;
const readBookmarks=()=>{try{return JSON.parse(localStorage.getItem(BOOK_KEY)||"[]")}catch{return []}};
const card=a=>`<article class="item"><div class="thumb">${a.cover_url?`<img src="${esc(a.cover_url)}" alt="">`:"ECC NEWS"}</div><div><small class="cat">${esc(a.category)}</small><h3><a href="article.html?id=${encodeURIComponent(a.id)}">${esc(a.title)}</a></h3><p class="desc">${esc(a.summary||"")}</p><div class="meta">${esc(a.author_name||"전자중앙통신")} · ${date(a.created_at)}</div></div></article>`;
function pager(){
 const total=Math.ceil(articles.length/PAGE_SIZE),box=$("eccPagination");if(!box)return;
 if(total<=1){box.innerHTML="";return}
 let html=`<button data-p="${page-1}" ${page===1?"disabled":""}>이전</button>`;
 for(let n=1;n<=total;n++)html+=`<button data-p="${n}" class="${n===page?"active":""}">${n}</button>`;
 html+=`<button data-p="${page+1}" ${page===total?"disabled":""}>다음</button><div class="ecc-page-info">총 ${articles.length}개 기사 · ${page}/${total}페이지</div>`;
 box.innerHTML=html;box.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>{page=Number(b.dataset.p);render();$("articles").scrollIntoView({behavior:"smooth"})});
}
function render(){
 const area=$("articles");if(!area)return;
 const start=(page-1)*PAGE_SIZE;
 area.innerHTML=articles.slice(start,start+PAGE_SIZE).map(card).join("")||'<p style="padding:20px">조건에 맞는 기사가 없습니다.</p>';
 pager();
}
function setSide(rows){
 const side=$("side");
 if(side){side.innerHTML='<h3>주요 뉴스</h3>'+rows.slice(0,4).map(a=>`<article class="headline-item"><span class="cat">${esc(a.category)}</span><h3><a href="article.html?id=${encodeURIComponent(a.id)}">${esc(a.title)}</a></h3><small>${date(a.created_at)}</small></article>`).join("")}
 const popular=$("popular");
 if(popular){popular.innerHTML='<h3>많이 본 뉴스 <small>POPULAR</small></h3>'+[...rows].sort((a,b)=>(b.views||0)-(a.views||0)).slice(0,5).map((a,i)=>`<div class="rank"><b>${i+1}</b><strong><a href="article.html?id=${encodeURIComponent(a.id)}">${esc(a.title)}</a><div class="meta">조회 ${Number(a.views||0).toLocaleString("ko-KR")}</div></strong></div>`).join("")}
}
async function load(){
 if($("today"))$("today").textContent=new Date().toLocaleDateString("ko-KR",{dateStyle:"full"});
 const params=new URLSearchParams(location.search),q=(params.get("q")||"").trim(),cat=params.get("category");
 if($("q"))$("q").value=q;
 if(!db){if($("articles"))$("articles").innerHTML='<p style="padding:20px">Supabase 연결 설정을 확인해 주세요. config.js의 URL과 공개 키가 필요합니다.</p>';return}
 let req=db.from("articles").select("*").eq("status","published").order("created_at",{ascending:false}).limit(300);
 if(cat)req=req.eq("category",cat);
 if(q)req=req.or(`title.ilike.%${q}%,summary.ilike.%${q}%,body.ilike.%${q}%`);
 const [{data,error},{data:breaking}] = await Promise.all([
   req,db.from("breaking_news").select("*").eq("active",true).order("created_at",{ascending:false}).limit(1)
 ]);
 if(error){$("articles").innerHTML=`<p style="padding:20px">기사를 불러오지 못했습니다: ${esc(error.message)}</p>`;return}
 articles=data||[];page=1;
 const lead=articles.find(a=>a.is_featured)||articles[0];
 if(lead){
   $("hero").href=`article.html?id=${encodeURIComponent(lead.id)}`;
   $("hero-cat").textContent=lead.category;
   $("hero-title").textContent=lead.title;
   $("hero-summary").textContent=lead.summary||"";
   $("hero-meta").textContent=`${lead.author_name||"전자중앙통신"} · ${date(lead.created_at)}`;
   if(lead.cover_url)$("hero").style.backgroundImage=`linear-gradient(0deg,rgba(8,20,32,.9),rgba(8,20,32,.05)),url("${lead.cover_url.replace(/"/g,"%22")}")`;
 }else $("hero-title").textContent="등록된 기사가 없습니다.";
 setSide(articles.filter(a=>a.id!==lead?.id));
 if($("list-title"))$("list-title").textContent=cat?`${cat} 뉴스`:q?"검색 결과":"최신 뉴스";
 if($("breaking")){const b=breaking?.[0];$("breaking").textContent=b?.text||"현재 등록된 속보가 없습니다.";if(b?.article_id)$("breaking").href=`article.html?id=${encodeURIComponent(b.article_id)}`}
 render();
}
document.addEventListener("DOMContentLoaded",()=>{
 if($("articles")&&!$("eccPagination")){const n=document.createElement("nav");n.id="eccPagination";n.className="ecc-pagination";$("articles").after(n)}
 if($("search"))$("search").addEventListener("submit",e=>{e.preventDefault();const v=$("q").value.trim();location.href=v?`index.html?q=${encodeURIComponent(v)}#latest`:"index.html"});
 document.querySelectorAll("[data-cat]").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();location.href=`index.html?category=${encodeURIComponent(a.dataset.cat)}#latest`}));
 load();
});
})();