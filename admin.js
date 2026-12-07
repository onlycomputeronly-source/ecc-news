(() => {
"use strict";
const C = window.ECC_CONFIG || {};
const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[ch]));
const say = (id, message) => { const el=$(id); if(el) el.textContent=message || ""; };
const categories = ["종합","학과","학급","사회","철도","게임","IT·기술","문화·생활"];
let db, user, role, reporterRows=[];

function showPanel(name) {
  document.querySelectorAll("[data-tab]").forEach(btn => {
    const active = btn.dataset.tab === name;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  ["articles","reporters","tips","polls","stats"].forEach(key => {
    const panel=$("tab-"+key);
    if(panel) panel.hidden = key !== name;
  });
  const jobs = {reporters, tips, polls, stats:statsDetail};
  if(jobs[name]) jobs[name]();
}
async function resultOrThrow(promise) {
  const result=await promise;
  if(result.error) throw result.error;
  return result;
}
async function loadStats() {
  const {data}=await resultOrThrow(db.from("articles").select("status"));
  const rows=data||[];
  $("total").textContent=rows.length;
  $("published").textContent=rows.filter(x=>x.status==="published").length;
  $("drafts").textContent=rows.filter(x=>x.status!=="published").length;
}
async function listArticles() {
  const {data}=await resultOrThrow(db.from("articles")
    .select("id,title,category,status,created_at,views")
    .order("created_at",{ascending:false}).limit(200));
  $("list").innerHTML=(data||[]).map(a=>`
    <div class="entry">
      <strong>${esc(a.title)}</strong>
      <small>${esc(a.category)} · ${esc(a.status)} · 조회 ${Number(a.views)||0} · ${a.created_at?new Date(a.created_at).toLocaleDateString("ko-KR"):""}</small>
      <div class="entry-actions"><button type="button" data-edit="${esc(a.id)}" class="light">수정</button>
      <button type="button" data-del="${esc(a.id)}" class="del">삭제</button></div>
    </div>`).join("") || "기사가 없습니다.";
  $("list").querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editArticle(b.dataset.edit)));
  $("list").querySelectorAll("[data-del]").forEach(b=>b.addEventListener("click",()=>deleteArticle(b.dataset.del)));
  await loadStats();
}
async function editArticle(id) {
  try {
    const {data:a}=await resultOrThrow(db.from("articles").select("*").eq("id",id).single());
    $("articleid").value=a.id;
    $("title").value=a.title||"";
    $("summary").value=a.summary||"";
    // 이전 카테고리 값도 선택 가능하게 임시 옵션으로 보존
    const select=$("category");
    [...select.options].forEach(o=>{if(!categories.includes(o.value))o.remove();});
    if(a.category && !categories.includes(a.category)) {
      const legacy=document.createElement("option");
      legacy.value=a.category; legacy.textContent=`${a.category} (기존 분류)`;
      select.add(legacy);
    }
    select.value=a.category||"종합";
    $("status").value=a.status==="published"?"published":"draft";
    $("body").value=a.body||"";
    $("featured").checked=!!a.is_featured;
    $("author-name").value=a.author_name||"";
    $("author-id").value=a.author_id||"";
    $("formtitle").textContent="기사 수정";
    say("formmsg","수정할 내용을 바꾼 뒤 저장하기를 누르세요.");
    window.scrollTo({top:0,behavior:"smooth"});
  } catch(err) { say("formmsg","기사 불러오기 실패: "+err.message); }
}
async function deleteArticle(id) {
  if (!confirm("이 기사를 삭제할까요?")) return;

  try {
    const { data, error } = await db
      .from("articles")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) throw error;

    if (!data || data.length === 0) {
      throw new Error(
        "삭제된 기사가 없습니다. Supabase RLS 삭제 권한을 확인해야 합니다."
      );
    }

    alert("기사가 정상적으로 삭제되었습니다.");
    await listArticles();

  } catch (err) {
    alert("기사 삭제 실패: " + err.message);
  }
}
function resetArticle() {
  const form = $("articleform");

  // HTML 기본 초기화 기능을 직접 호출
  HTMLFormElement.prototype.reset.call(form);

  $("articleid").value = "";
  $("formtitle").textContent = "새 기사 작성";
  $("author-id").value = "";

  const select = $("category");

  [...select.options].forEach(o => {
    if (!categories.includes(o.value)) {
      o.remove();
    }
  });

  say("formmsg", "");
}
async function reporters() {
  try {
    const {data}=await resultOrThrow(db.from("profiles").select("*").order("display_name"));
    reporterRows=data||[];
    $("reporter-admin-list").innerHTML=reporterRows.map(r=>`
      <div class="entry"><b>${esc(r.display_name||"기자")}</b>
      <small>${esc(r.department||"부서 미지정")} · ${esc(r.position||"직책 미지정")} · ${esc(r.role||"")}</small>
      <div class="entry-actions"><button type="button" class="light" data-r-edit="${esc(r.id)}">수정</button></div></div>`).join("")||"등록된 기자 프로필이 없습니다.";
    $("r-user").innerHTML='<option value="">계정 선택</option>'+reporterRows.map(r=>
      `<option value="${esc(r.id)}">${esc(r.display_name||r.id)} (${esc(r.role||"reporter")})</option>`).join("");
    $("author-id").innerHTML='<option value="">현재 로그인 계정</option>'+reporterRows
      .filter(r=>["admin","editor","reporter"].includes(r.role))
      .map(r=>`<option value="${esc(r.id)}">${esc(r.display_name||"기자")}</option>`).join("");
    $("reporter-admin-list").querySelectorAll("[data-r-edit]").forEach(b=>b.addEventListener("click",()=>{
      const r=reporterRows.find(x=>x.id===b.dataset.rEdit); if(!r)return;
      $("r-id").value=r.id; $("r-user").value=r.id; $("r-name").value=r.display_name||"";
      $("r-dept").value=r.department||""; $("r-title").value=r.position||"";
      $("r-beat").value=r.beat||""; $("r-photo").value=r.photo_url||"";
      $("r-bio").value=r.bio||""; $("r-public").checked=r.is_public!==false;
    }));
  } catch(err) { say("reporter-admin-list","기자 목록을 불러오지 못했습니다: "+err.message); }
}
async function tips() {
  try {
    const {data}=await resultOrThrow(db.from("news_tips").select("*").order("created_at",{ascending:false}).limit(100));
    $("tip-admin-list").innerHTML=(data||[]).map(t=>`
      <div class="entry"><b>${esc(t.title||"제목 없는 제보")}</b>
      <p>${esc(t.body||t.content||"")}</p>
      <small>${esc(t.sender_name||"익명")} · ${esc(t.contact||"연락처 없음")} · ${esc(t.status||"접수")}</small>
      <div class="entry-actions"><button type="button" class="light" data-tip="${esc(t.id)}" data-status="reviewing">검토 중</button>
      <button type="button" class="light" data-tip="${esc(t.id)}" data-status="closed">종료</button></div></div>`).join("")||"접수된 제보가 없습니다.";
    $("tip-admin-list").querySelectorAll("[data-tip]").forEach(b=>b.addEventListener("click",async()=>{
      try { await resultOrThrow(db.from("news_tips").update({status:b.dataset.status}).eq("id",b.dataset.tip)); await tips(); }
      catch(err) { alert("제보 상태 변경 실패: "+err.message); }
    }));
  } catch(err) { $("tip-admin-list").textContent="제보 목록을 불러오지 못했습니다: "+err.message; }
}
async function polls() {
  try {
    const {data}=await resultOrThrow(db.from("polls").select("*,poll_options(*)").order("created_at",{ascending:false}));
    $("poll-admin-list").innerHTML=(data||[]).map(p=>`
      <div class="entry"><b>${esc(p.question)}</b><small>${p.active?"공개":"비공개"} · ${(p.poll_options||[]).length}개 항목</small>
      <div class="entry-actions"><button type="button" class="light" data-poll="${esc(p.id)}">${p.active?"비공개 전환":"공개 전환"}</button>
      <button type="button" class="del" data-poll-del="${esc(p.id)}">삭제</button></div></div>`).join("")||"등록된 투표가 없습니다.";
    $("poll-admin-list").querySelectorAll("[data-poll]").forEach(b=>b.addEventListener("click",async()=>{
      const p=data.find(x=>x.id===b.dataset.poll); if(!p)return;
      try { await resultOrThrow(db.from("polls").update({active:!p.active}).eq("id",p.id)); await polls(); }
      catch(err) { alert("투표 변경 실패: "+err.message); }
    }));
    $("poll-admin-list").querySelectorAll("[data-poll-del]").forEach(b=>b.addEventListener("click",async()=>{
      if(!confirm("투표를 삭제할까요?"))return;
      try { await resultOrThrow(db.from("polls").delete().eq("id",b.dataset.poll)); await polls(); }
      catch(err) { alert("투표 삭제 실패: "+err.message); }
    }));
  } catch(err) { say("poll-admin-list","투표 목록 오류: "+err.message); }
}
async function statsDetail() {
  try {
    const [{data:arts},{data:tipsData}]=await Promise.all([
      resultOrThrow(db.from("articles").select("title,views,created_at,status").order("views",{ascending:false}).limit(20)),
      resultOrThrow(db.from("news_tips").select("id"))
    ]);
    $("stats-detail").innerHTML=`<p>접수 제보: ${(tipsData||[]).length}건</p>`+
      (arts||[]).map(a=>`<div class="entry">${esc(a.title)} <b>${Number(a.views)||0}회</b></div>`).join("");
  } catch(err) { $("stats-detail").textContent="통계 조회 실패: "+err.message; }
}
async function saveArticle(e) {
  e.preventDefault(); say("formmsg","저장 중…");
  try {
    const id=$("articleid").value, file=$("image").files[0];
    let cover_url;
    if(file) {
      if(file.size>5*1024*1024) throw new Error("이미지는 5MB 이하로 등록하세요.");
      if(!["image/jpeg","image/png","image/webp"].includes(file.type)) throw new Error("JPG, PNG, WEBP 이미지만 업로드할 수 있습니다.");
      const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
      const path=`${user.id}/${crypto.randomUUID()}.${ext}`;
      await resultOrThrow(db.storage.from("article-images").upload(path,file));
      cover_url=db.storage.from("article-images").getPublicUrl(path).data.publicUrl;
    }
    const payload={
      title:$("title").value.trim(), summary:$("summary").value.trim(),
      category:$("category").value, status:$("status").value,
      body:$("body").value, author_id:$("author-id").value||user.id,
      author_name:$("author-name").value.trim()||user.user_metadata?.name||user.email,
      is_featured:$("featured").checked, updated_at:new Date().toISOString()
    };
    if(cover_url) payload.cover_url=cover_url;
    if(payload.is_featured) await resultOrThrow(db.from("articles").update({is_featured:false}).eq("is_featured",true));
    if(id) {
      const {data,error}=await db.from("articles").update(payload).eq("id",id).select("id").maybeSingle();
      if(error) throw error;
      if(!data) throw new Error("수정된 행이 없습니다. 로그인 권한 또는 Supabase RLS 정책을 확인해야 합니다.");
    } else {
      await resultOrThrow(db.from("articles").insert(payload));
    }
    say("formmsg",id?"기사를 수정했습니다.":"기사를 등록했습니다.");
    resetArticle(); await listArticles();
  } catch(err) { say("formmsg","저장 실패: "+err.message); }
}
async function saveReporter(e) {
  e.preventDefault();
  const id=$("r-user").value||$("r-id").value;
  if(!id) { say("reporter-msg","연결할 Supabase 사용자 계정을 선택하세요."); return; }
  const payload={
    id, display_name:$("r-name").value.trim(), department:$("r-dept").value.trim(),
    position:$("r-title").value.trim(), beat:$("r-beat").value.trim(),
    photo_url:$("r-photo").value.trim(), bio:$("r-bio").value.trim(),
    is_public:$("r-public").checked
  };
  try {
    await resultOrThrow(db.from("profiles").upsert(payload));
    say("reporter-msg","기자 정보를 저장했습니다."); $("reporter-form").reset(); $("r-id").value=""; await reporters();
  } catch(err) { say("reporter-msg","저장 실패: "+err.message); }
}
async function startSession() {
  const {data:{session},error}=await db.auth.getSession();
  if(error) throw error;
  if(session) { user=session.user; await showDashboard(); }
}
async function showDashboard() {
  const {data:p,error}=await db.from("profiles").select("role").eq("id",user.id).single();
  if(error) { say("loginmsg","계정 권한 확인 실패: "+error.message); return; }
  role=p?.role;
  if(!["admin","editor","reporter"].includes(role)) {
    say("loginmsg","뉴스룸 권한이 없는 계정입니다."); await db.auth.signOut(); return;
  }
  $("login").hidden=true; $("dashboard").hidden=false;
  if(role==="reporter") {
    document.querySelectorAll('[data-tab="reporters"],[data-tab="tips"],[data-tab="polls"],[data-tab="stats"]').forEach(b=>b.hidden=true);
  }
  await listArticles();
  if(role!=="reporter") await reporters();
  showPanel("articles");
}
document.addEventListener("DOMContentLoaded",async()=>{
  try {
    if(!window.supabase || !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY) throw new Error("config.js의 Supabase URL과 anon key 설정을 확인하세요.");
    db=window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY);
    $("loginform").addEventListener("submit",async e=>{
      e.preventDefault(); say("loginmsg","로그인 중…");
      try {
        const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
        if(error) throw error; user=data.user; await showDashboard();
      } catch(err) { say("loginmsg","로그인 실패: "+err.message); }
    });
    $("logout").addEventListener("click",async()=>{await db.auth.signOut();location.reload();});
    $("reset").addEventListener("click",resetArticle);
    $("articleform").addEventListener("submit",saveArticle);
    $("reporter-form").addEventListener("submit",saveReporter);
    $("r-reset").addEventListener("click",()=>{$("reporter-form").reset();$("r-id").value="";say("reporter-msg","");});
    document.querySelectorAll("[data-tab]").forEach(btn=>btn.addEventListener("click",()=>showPanel(btn.dataset.tab)));
    $("breakingform").addEventListener("submit",async e=>{
      e.preventDefault();
      try {
        await resultOrThrow(db.from("breaking_news").update({active:false}).eq("active",true));
        await resultOrThrow(db.from("breaking_news").insert({text:$("breakingtext").value.trim(),active:true,created_by:user.id}));
        say("breakingmsg","속보를 게시했습니다."); $("breakingtext").value="";
      } catch(err) { say("breakingmsg","속보 게시 실패: "+err.message); }
    });
    $("clearbreaking").addEventListener("click",async()=>{
      try { await resultOrThrow(db.from("breaking_news").update({active:false}).eq("active",true)); say("breakingmsg","속보를 해제했습니다."); }
      catch(err) { say("breakingmsg","속보 해제 실패: "+err.message); }
    });
    $("poll-form").addEventListener("submit",async e=>{
      e.preventDefault();
      const labels=$("poll-options").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
      if(labels.length<2) { say("poll-admin-msg","선택 항목을 두 개 이상 입력하세요."); return; }
      try {
        const {data:p}=await resultOrThrow(db.from("polls").insert({
          question:$("poll-question").value.trim(),
          ends_at:$("poll-end").value?new Date($("poll-end").value).toISOString():null,
          active:$("poll-active").checked,created_by:user.id
        }).select().single());
        await resultOrThrow(db.from("poll_options").insert(labels.map((label,i)=>({poll_id:p.id,label,sort_order:i}))));
        say("poll-admin-msg","투표를 생성했습니다."); $("poll-form").reset(); await polls();
      } catch(err) { say("poll-admin-msg","투표 생성 실패: "+err.message); }
    });
    await startSession();
  } catch(err) { say("loginmsg","초기화 오류: "+err.message); }
});
})();
