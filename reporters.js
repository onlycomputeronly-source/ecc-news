(() => {
const C=window.ECC_CONFIG||{},db=window.supabase?.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
document.addEventListener("DOMContentLoaded",async()=>{
 if(!db){$("reporters").textContent="Supabase 설정을 확인해 주세요.";return}
 const {data,error}=await db.from("profiles").select("id,display_name,department,position,beat,photo_url,bio").eq("is_public",true).eq("role","reporter").order("display_name");
 if(error){$("reporters").textContent="기자단을 불러오지 못했습니다: "+error.message;return}
 $("reporters").innerHTML=(data||[]).map(p=>`<article class="profile">${p.photo_url?`<img class="avatar" src="${esc(p.photo_url)}" alt="">`:`<div class="avatar">${esc((p.display_name||"기자").slice(0,1))}</div>`}<h2>${esc(p.display_name||"ECC 기자")}</h2><div class="tag">${esc(p.department||"전자중앙통신")} · ${esc(p.position||"기자")}</div><p>${esc(p.bio||p.beat||"소개 정보가 등록되지 않았습니다.")}</p>${p.beat?`<small class="muted">담당 분야: ${esc(p.beat)}</small>`:""}</article>`).join("")||"공개된 기자 프로필이 없습니다.";
});
})();