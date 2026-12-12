(() => {
const C=window.ECC_CONFIG||{},db=window.supabase?.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const types={photo:["ECC PHOTO","현장과 사건의 순간을 사진으로 기록합니다."],video:["ECC VIDEO","뉴스 영상과 취재 영상을 제공합니다."],special:["ECC SPECIAL","기획·심층 보도를 주제별로 모았습니다."],graphic:["ECC GRAPHIC","숫자와 자료를 그래픽으로 전달합니다."],issue:["ECC ISSUE","주요 사건과 현안을 주제별로 정리합니다."],data:["ECC DATA","자료와 통계 콘텐츠를 제공합니다."],rail:["ECC RAIL","철도 정책·산업·기술 전문 콘텐츠입니다."],school:["ECC SCHOOL","학과·학급·학교 공동체의 주요 소식을 모았습니다."]};
document.addEventListener("DOMContentLoaded",async()=>{
 const type=(new URLSearchParams(location.search).get("type")||"special").toLowerCase(),meta=types[type]||types.special;
 $("title").textContent=meta[0];$("intro").textContent=meta[1];document.title=meta[0]+" | ECC";
 if(!db){$("content-list").textContent="Supabase 설정을 확인해 주세요.";return}
 const {data,error}=await db.from("content_items").select("*").eq("content_type",type).eq("status","published").order("published_at",{ascending:false}).order("created_at",{ascending:false}).limit(100);
 if(error){$("content-list").textContent="콘텐츠 조회 오류: "+error.message;return}
 $("content-list").innerHTML=(data||[]).map(x=>`<article class="card"><div class="cover">${x.image_url?`<img src="${esc(x.image_url)}" alt="">`:meta[0]}</div><section><small class="tag">${meta[0]}</small><h2>${x.article_id?`<a href="article.html?id=${encodeURIComponent(x.article_id)}">${esc(x.title)}</a>`:esc(x.title)}</h2><p>${esc(x.summary||x.body||"")}</p>${x.content_url?`<a href="${esc(x.content_url)}" target="_blank" rel="noopener">콘텐츠 보기 ↗</a>`:""}<div class="date">${x.published_at?new Date(x.published_at).toLocaleDateString("ko-KR"):new Date(x.created_at).toLocaleDateString("ko-KR")}</div></section></article>`).join("")||"아직 공개된 콘텐츠가 없습니다.";
});
})();