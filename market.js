(() => {
const C=window.ECC_CONFIG||{},db=window.supabase?.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
document.addEventListener("DOMContentLoaded",async()=>{
 if(!db){$("quotes").textContent="Supabase 설정을 확인해 주세요.";return}
 const {data,error}=await db.from("market_quotes").select("*").eq("is_visible",true).order("as_of",{ascending:false}).limit(80);
 if(error){$("quotes").textContent="경제 지표를 불러오지 못했습니다: "+error.message;return}
 $("quotes").innerHTML=(data||[]).map(q=>`<article class="quote"><h2>${esc(q.name)} <small class="muted">${esc(q.symbol)}</small></h2><div class="price">${Number(q.price).toLocaleString("ko-KR",{maximumFractionDigits:4})}</div><div class="change ${Number(q.change_value)>=0?"up":"down"}">${q.change_value==null?"":Number(q.change_value)>0?"▲ ":Number(q.change_value)<0?"▼ ":""}${q.change_value==null?"":Math.abs(Number(q.change_value)).toLocaleString("ko-KR")} ${q.change_percent==null?"":`(${Number(q.change_percent).toFixed(2)}%)`}</div><p class="muted">출처: ${esc(q.source)}<br>기준 시각: ${new Date(q.as_of).toLocaleString("ko-KR")}</p></article>`).join("")||"현재 등록된 시장 지표가 없습니다. 데이터 제공기관 및 API 연결 후 표시됩니다.";
});
})();