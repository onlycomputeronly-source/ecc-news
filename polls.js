(() => {
const C=window.ECC_CONFIG||{},db=window.supabase?.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let user=null;
async function auth(){
 const {data:{session}}=await db.auth.getSession();user=session?.user||null;
 if(user)$("auth-box").innerHTML=`<b>${esc(user.email)}</b>로 로그인 중 <button class="btn light" id="signout">로그아웃</button>`;
 else $("auth-box").innerHTML=`<b>투표 참여 로그인</b><form id="auth-form"><input id="auth-email" type="email" placeholder="이메일" required><input id="auth-password" type="password" minlength="6" placeholder="비밀번호" required><button class="btn">로그인</button><button type="button" class="btn light" id="signup">회원가입</button></form>`;
 if(user)$("signout").onclick=async()=>{await db.auth.signOut();load()};
 else{$("auth-form").onsubmit=async e=>{e.preventDefault();const {error}=await db.auth.signInWithPassword({email:$("auth-email").value.trim(),password:$("auth-password").value});$("poll-msg").textContent=error?"로그인 실패: "+error.message:"로그인되었습니다.";if(!error)load()};
 $("signup").onclick=async()=>{const {error}=await db.auth.signUp({email:$("auth-email").value.trim(),password:$("auth-password").value});$("poll-msg").textContent=error?"가입 실패: "+error.message:"가입 요청을 보냈습니다. 이메일 인증이 설정되어 있다면 메일함을 확인해 주세요."}}
}
async function result(el,id){
 const {data:opts,error}=await db.from("poll_options").select("id,label").eq("poll_id",id);if(error){$("poll-msg").textContent=error.message;return}
 const {data:counts,error:ce}=await db.rpc("ecc_poll_results",{poll_id_input:id});if(ce){$("poll-msg").textContent=ce.message;return}
 const total=(counts||[]).reduce((s,x)=>s+Number(x.vote_count||0),0),box=el.querySelector(".results");
 box.hidden=false;box.innerHTML=(opts||[]).map(o=>{const n=Number((counts||[]).find(x=>x.option_id===o.id)?.vote_count||0),pct=total?Math.round(n/total*100):0;return `<div style="margin:10px 0"><b>${esc(o.label)}</b><span style="float:right">${pct}% · ${n}표</span><div class="bar"><i style="width:${pct}%"></i></div></div>`}).join("")+`<small class="muted">총 ${total}표</small>`;
}
async function load(){
 if(!db){$("poll-list").textContent="Supabase 설정을 확인해 주세요.";return}
 await auth();
 const {data:polls,error}=await db.from("polls").select("id,question,ends_at,active,created_at,poll_options(id,label,sort_order)").eq("active",true).order("created_at",{ascending:false});
 if(error){$("poll-list").textContent="투표를 불러오지 못했습니다: "+error.message;return}
 $("poll-list").innerHTML=(polls||[]).map(p=>`<section class="poll" data-id="${p.id}"><h2>${esc(p.question)}</h2><form class="vote-form">${(p.poll_options||[]).sort((a,b)=>a.sort_order-b.sort_order).map(o=>`<label class="option"><input type="radio" name="option" value="${o.id}" required> ${esc(o.label)}</label>`).join("")}<button class="btn" ${p.ends_at&&new Date(p.ends_at)<new Date()?"disabled":""}>투표하기</button></form><button type="button" class="btn light results-btn">결과 보기</button><div class="results" hidden></div><p class="muted">${p.ends_at?"마감 "+new Date(p.ends_at).toLocaleString("ko-KR"):"상시 투표"}</p></section>`).join("")||"현재 진행 중인 투표가 없습니다.";
 document.querySelectorAll(".poll").forEach(el=>{const id=el.dataset.id;el.querySelector(".vote-form").onsubmit=async e=>{e.preventDefault();if(!user){$("poll-msg").textContent="투표하려면 로그인해 주세요.";return}const option_id=new FormData(e.target).get("option");const {error}=await db.from("poll_votes").insert({poll_id:id,option_id,user_id:user.id});if(error)$("poll-msg").textContent=error.code==="23505"?"이미 참여한 투표입니다.":error.message;else{$("poll-msg").textContent="투표가 반영되었습니다.";result(el,id)}};el.querySelector(".results-btn").onclick=()=>result(el,id)});
}
document.addEventListener("DOMContentLoaded",load);
})();