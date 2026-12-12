(() => {
const C=window.ECC_CONFIG||{},db=window.supabase?.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function load(){
 if(!db){$("live-list").textContent="Supabase 설정을 확인해 주세요.";return}
 const {data:events,error}=await db.from("live_events").select("id,title,summary,status,created_at").in("status",["live","ended"]).order("created_at",{ascending:false}).limit(30);
 if(error){$("live-list").textContent="라이브 목록을 불러오지 못했습니다: "+error.message;return}
 const rows=events||[];if(!rows.length){$("live-list").textContent="현재 진행 중이거나 종료된 라이브가 없습니다.";return}
 $("live-list").innerHTML=rows.map(e=>`<section class="event"><span class="live">${e.status==="live"?"● LIVE":"종료"}</span><h2>${esc(e.title)}</h2><p>${esc(e.summary||"")}</p><div id="updates-${e.id}">진행 기록을 불러오는 중입니다.</div></section>`).join("");
 for(const e of rows){const {data}=await db.from("live_updates").select("body,created_at").eq("event_id",e.id).eq("status","published").order("created_at",{ascending:false}).limit(50);const box=$("updates-"+e.id);box.innerHTML=(data||[]).map(u=>`<div class="update"><small class="muted">${new Date(u.created_at).toLocaleString("ko-KR")}</small><p>${esc(u.body)}</p></div>`).join("")||'<small class="muted">아직 등록된 업데이트가 없습니다.</small>'}
}
document.addEventListener("DOMContentLoaded",()=>{load();setInterval(load,60000)});
})();