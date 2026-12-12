(() => {
"use strict";
const C=window.ECC_CONFIG||{},$=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const note=(id,t)=>{const e=$(id);if(e)e.textContent=t||""};
let db,user,role,profiles=[];
const cats=["종합","학과","학급","사회","철도","게임","IT·기술","문화·생활"];
async function must(p){const r=await p;if(r.error)throw r.error;return r}
function canEdit(){return ["admin","editor"].includes(role)}
function tabs(name){document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));document.querySelectorAll(".tab").forEach(p=>p.hidden=p.id!=="tab-"+name);const f={articles:articles,reporters:reporters,comments:comments,tips:tips,content:content,polls:polls,market:market,newsletter:newsletter,live:live,activity:activity}[name];if(f)f().catch(e=>console.error(e))}
async function audit(action,entityType,entityId,details={}){try{await db.from("editorial_activity").insert({actor_id:user.id,action,entity_type:entityType,entity_id:entityId,details})}catch(e){console.warn("activity log:",e.message)}}
async function dashboardStats(){
 const [a,c]=await Promise.all([
  must(db.from("articles").select("id,status,review_status")),
  must(db.from("article_comments").select("id,status"))
 ]);
 $("stat-total").textContent=a.data.length;
 $("stat-published").textContent=a.data.filter(x=>x.status==="published").length;
 $("stat-pending").textContent=a.data.filter(x=>["submitted","in_review"].includes(x.review_status)).length;
 $("stat-comments").textContent=c.data.filter(x=>x.status==="pending").length;
}
function resetArticle(){HTMLFormElement.prototype.reset.call($("article-form"));$("article-id").value="";$("article-form-title").textContent="기사 작성";note("article-msg","")}
async function articles(){
 const {data}=await must(db.from("articles").select("*").order("created_at",{ascending:false}).limit(250));
 $("article-list").innerHTML=(data||[]).map(a=>`<article class="entry"><b>${esc(a.title)}</b><small>${esc(a.category)} · <span class="pill">${esc(a.status)}</span> <span class="pill ${["submitted","in_review"].includes(a.review_status)?"red":""}">${esc(a.review_status||"legacy")}</span> · 조회 ${Number(a.views||0).toLocaleString("ko-KR")}</small><div class="entry-actions"><button class="btn" data-edit-article="${a.id}">수정</button>${canEdit()&&["submitted","in_review"].includes(a.review_status)?`<button class="btn primary" data-approve="${a.id}">승인·발행</button><button class="btn danger" data-reject="${a.id}">반려</button>`:""}<button class="btn" data-history="${a.id}">수정 이력</button></div><div id="history-${a.id}"></div></article>`).join("")||"등록된 기사가 없습니다.";
 $("article-list").querySelectorAll("[data-edit-article]").forEach(b=>b.onclick=()=>editArticle(b.dataset.editArticle));
 $("article-list").querySelectorAll("[data-approve]").forEach(b=>b.onclick=()=>approve(b.dataset.approve));
 $("article-list").querySelectorAll("[data-reject]").forEach(b=>b.onclick=()=>reject(b.dataset.reject));
 $("article-list").querySelectorAll("[data-history]").forEach(b=>b.onclick=()=>history(b.dataset.history));
 await dashboardStats();
}
async function editArticle(id){
 const {data:a}=await must(db.from("articles").select("*").eq("id",id).single());
 $("article-id").value=a.id;$("article-title").value=a.title||"";$("article-summary").value=a.summary||"";
 $("article-category").value=a.category||"종합";$("article-body").value=a.body||"";$("article-featured").checked=!!a.is_featured;
 $("article-revision-note").value="";$("article-scheduled").value=a.scheduled_at?new Date(a.scheduled_at).toISOString().slice(0,16):"";
 const mode=a.status==="published"?"published":a.review_status==="submitted"?"submitted":a.scheduled_at?"scheduled":"draft";
 $("article-mode").value=mode;$("article-form-title").textContent="기사 수정";window.scrollTo({top:0,behavior:"smooth"});
}
async function approve(id){
 if(!confirm("이 기사를 승인하고 발행할까요?"))return;
 try{await must(db.from("articles").update({status:"published",review_status:"approved",reviewed_by:user.id,reviewed_at:new Date().toISOString(),published_at:new Date().toISOString(),scheduled_at:null}).eq("id",id));await audit("approve","article",id);await articles()}
 catch(e){alert("승인 실패: "+e.message)}
}
async function reject(id){
 const reason=prompt("반려 사유를 입력해 주세요.");if(reason===null)return;
 try{await must(db.from("articles").update({status:"draft",review_status:"rejected",review_note:reason,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",id));await audit("reject","article",id,{reason});await articles()}
 catch(e){alert("반려 실패: "+e.message)}
}
async function history(id){
 const el=$("history-"+id);
 if(el.dataset.loaded==="1"){el.hidden=!el.hidden;return}
 try{const {data}=await must(db.from("article_revisions").select("id,revision_note,created_at,editor_id,snapshot").eq("article_id",id).order("created_at",{ascending:false}).limit(15));
 el.innerHTML=(data||[]).map(r=>`<div class="entry"><small>${new Date(r.created_at).toLocaleString("ko-KR")} · ${esc(r.revision_note||"수정")}</small><p><b>${esc(r.snapshot?.title||"이전 버전")}</b></p><details><summary>이전 원문 보기</summary><pre style="white-space:pre-wrap">${esc(r.snapshot?.body||"")}</pre></details></div>`).join("")||'<small>기록된 수정 이력이 없습니다.</small>';el.dataset.loaded="1"
 }catch(e){el.textContent="수정 이력 조회 실패: "+e.message}
}
async function saveArticle(e){
 e.preventDefault();note("article-msg","저장 중…");
 try{
  const id=$("article-id").value,file=$("article-image").files[0],mode=$("article-mode").value;
  if(mode==="published"&&!canEdit())throw Error("기자는 직접 발행할 수 없습니다. 편집 검토를 요청해 주세요.");
  let cover_url;
  if(file){if(file.size>5*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error("JPG·PNG·WEBP, 5MB 이하 이미지를 등록해 주세요.");
   const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg",path=`${user.id}/${crypto.randomUUID()}.${ext}`;
   await must(db.storage.from("article-images").upload(path,file));cover_url=db.storage.from("article-images").getPublicUrl(path).data.publicUrl}
  const payload={title:$("article-title").value.trim(),summary:$("article-summary").value.trim(),category:$("article-category").value,body:$("article-body").value.trim(),is_featured:$("article-featured").checked,revision_note:$("article-revision-note").value.trim(),updated_at:new Date().toISOString()};
  if(mode==="published"){payload.status="published";payload.review_status="approved";payload.scheduled_at=null;payload.published_at=new Date().toISOString();payload.reviewed_by=user.id;payload.reviewed_at=new Date().toISOString()}
  else if(mode==="scheduled"){if(!canEdit())throw Error("예약 발행은 편집자 또는 관리자만 설정할 수 있습니다.");if(!$("article-scheduled").value)throw Error("예약 발행 시각을 입력해 주세요.");const when=new Date($("article-scheduled").value);if(when<=new Date())throw Error("예약 시각은 현재 이후로 설정해 주세요.");payload.status="draft";payload.review_status="approved";payload.scheduled_at=when.toISOString()}
  else if(mode==="submitted"){payload.status="draft";payload.review_status="submitted";payload.scheduled_at=null}
  else{payload.status="draft";payload.review_status="draft";payload.scheduled_at=null}
  if(cover_url)payload.cover_url=cover_url;
  if(payload.is_featured&&canEdit())await must(db.from("articles").update({is_featured:false}).eq("is_featured",true));
  let saved;
  if(id)saved=await must(db.from("articles").update(payload).eq("id",id).select("id").maybeSingle());
  else{payload.author_id=user.id;payload.author_name=profiles.find(p=>p.id===user.id)?.display_name||user.user_metadata?.name||user.email;saved=await must(db.from("articles").insert(payload).select("id").single())}
  if(id&&!saved.data)throw Error("수정된 기사가 없습니다. 권한을 확인해 주세요.");
  const entityId=id||saved.data.id;await audit(id?"update":"create","article",entityId,{mode});
  note("article-msg",mode==="submitted"?"편집국 검토 요청을 보냈습니다.":mode==="scheduled"?"예약 발행으로 저장했습니다.":mode==="published"?"기사를 발행했습니다.":"임시 저장했습니다.");
  resetArticle();await articles();
 }catch(e){note("article-msg","저장 실패: "+e.message)}
}
async function reporters(){
 const {data}=await must(db.from("profiles").select("id,display_name,role,department,position,beat,photo_url,bio,is_public").order("display_name"));
 profiles=data||[];$("reporter-id").innerHTML='<option value="">기존 계정 선택</option>'+profiles.map(p=>`<option value="${p.id}">${esc(p.display_name||p.id)} · ${esc(p.role)}</option>`).join("");
 $("reporter-list").innerHTML=profiles.map(p=>`<div class="entry"><b>${esc(p.display_name||"기자")}</b><small>${esc(p.department||"부서 미지정")} · ${esc(p.position||"직책 미지정")} · ${esc(p.role)} · ${p.is_public?"공개":"비공개"}</small><button class="btn" data-profile="${p.id}">편집</button></div>`).join("")||"등록 기자가 없습니다.";
 $("reporter-list").querySelectorAll("[data-profile]").forEach(b=>b.onclick=()=>{const p=profiles.find(x=>x.id===b.dataset.profile);$("reporter-id").value=p.id;$("reporter-name").value=p.display_name||"";$("reporter-dept").value=p.department||"";$("reporter-position").value=p.position||"";$("reporter-beat").value=p.beat||"";$("reporter-photo").value=p.photo_url||"";$("reporter-bio").value=p.bio||"";$("reporter-public").checked=p.is_public!==false});
}
async function saveReporter(e){
 e.preventDefault();if(role!=="admin"){note("reporter-msg","기자 정보 수정은 관리자 권한이 필요합니다.",true);return}
 const id=$("reporter-id").value;if(!id){note("reporter-msg","먼저 연결된 계정을 선택해 주세요.");return}
 try{await must(db.from("profiles").update({display_name:$("reporter-name").value.trim(),department:$("reporter-dept").value.trim(),position:$("reporter-position").value.trim(),beat:$("reporter-beat").value.trim(),photo_url:$("reporter-photo").value.trim(),bio:$("reporter-bio").value.trim(),is_public:$("reporter-public").checked}).eq("id",id));await audit("update","profile",id);note("reporter-msg","기자 프로필을 저장했습니다.");await reporters()}
 catch(e){note("reporter-msg","저장 실패: "+e.message)}
}
async function comments(){
 const {data}=await must(db.from("article_comments").select("id,article_id,user_id,body,status,created_at,articles(title)").order("created_at",{ascending:false}).limit(100));
 $("comment-admin-list").innerHTML=(data||[]).map(c=>`<div class="entry"><b>${esc(c.articles?.title||"기사")}</b><p>${esc(c.body)}</p><small>${new Date(c.created_at).toLocaleString("ko-KR")} · ${esc(c.status)}</small><div class="entry-actions"><button class="btn primary" data-comment-approve="${c.id}">공개 승인</button><button class="btn danger" data-comment-delete="${c.id}">삭제</button></div></div>`).join("")||"댓글이 없습니다.";
 $("comment-admin-list").querySelectorAll("[data-comment-approve]").forEach(b=>b.onclick=async()=>{try{await must(db.from("article_comments").update({status:"approved"}).eq("id",b.dataset.commentApprove));await comments();await dashboardStats()}catch(e){alert(e.message)}});
 $("comment-admin-list").querySelectorAll("[data-comment-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("댓글을 삭제할까요?"))return;try{await must(db.from("article_comments").delete().eq("id",b.dataset.commentDelete));await comments();await dashboardStats()}catch(e){alert(e.message)}});
}
async function tips(){
 const {data}=await must(db.from("news_tips").select("*").order("created_at",{ascending:false}).limit(150));
 $("tips-list").innerHTML=(data||[]).map(t=>`<div class="entry"><b>${esc(t.title||"제목 없는 제보")}</b><p>${esc(t.body||"")}</p><small>${esc(t.sender_name||"익명")} · ${esc(t.contact||"연락처 없음")} · ${esc(t.status||"received")} · ${new Date(t.created_at).toLocaleString("ko-KR")}</small><div class="entry-actions"><button class="btn" data-tip-status="${t.id}" data-status="reviewing">검토 중</button><button class="btn" data-tip-status="${t.id}" data-status="closed">종료</button></div></div>`).join("")||"접수된 제보가 없습니다.";
 $("tips-list").querySelectorAll("[data-tip-status]").forEach(b=>b.onclick=async()=>{try{await must(db.from("news_tips").update({status:b.dataset.status}).eq("id",b.dataset.tipStatus));await audit("status","news_tip",b.dataset.tipStatus,{status:b.dataset.status});await tips()}catch(e){alert(e.message)}});
}
async function content(){
 const {data}=await must(db.from("content_items").select("*").order("created_at",{ascending:false}).limit(150));
 $("content-list").innerHTML=(data||[]).map(x=>`<div class="entry"><b>${esc(x.title)}</b><small>${esc(x.content_type)} · ${esc(x.status)} · ${new Date(x.created_at).toLocaleDateString("ko-KR")}</small><div class="entry-actions"><button class="btn" data-content-edit="${x.id}">편집</button><button class="btn danger" data-content-delete="${x.id}">삭제</button></div></div>`).join("")||"등록 콘텐츠가 없습니다.";
 $("content-list").querySelectorAll("[data-content-edit]").forEach(b=>b.onclick=()=>{const x=data.find(v=>v.id===b.dataset.contentEdit);$("content-id").value=x.id;$("content-type").value=x.content_type;$("content-title").value=x.title;$("content-summary").value=x.summary||"";$("content-body").value=x.body||"";$("content-image").value=x.image_url||"";$("content-url").value=x.content_url||"";$("content-article").value=x.article_id||"";$("content-status").value=x.status});
 $("content-list").querySelectorAll("[data-content-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("콘텐츠를 삭제할까요?"))return;try{await must(db.from("content_items").delete().eq("id",b.dataset.contentDelete));await content()}catch(e){alert(e.message)}});
}
async function polls(){
 const {data}=await must(db.from("polls").select("*,poll_options(*)").order("created_at",{ascending:false}).limit(100));
 $("poll-list").innerHTML=(data||[]).map(p=>`<div class="entry"><b>${esc(p.question)}</b><small>${p.active?"공개":"비공개"} · ${(p.poll_options||[]).length}개 선택지</small><div class="entry-actions"><button class="btn" data-poll-toggle="${p.id}" data-active="${p.active}">${p.active?"비공개":"공개"}</button><button class="btn danger" data-poll-delete="${p.id}">삭제</button></div></div>`).join("")||"투표가 없습니다.";
 $("poll-list").querySelectorAll("[data-poll-toggle]").forEach(b=>b.onclick=async()=>{try{await must(db.from("polls").update({active:b.dataset.active!=="true"}).eq("id",b.dataset.pollToggle));await polls()}catch(e){alert(e.message)}});
 $("poll-list").querySelectorAll("[data-poll-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("투표를 삭제할까요?"))return;try{await must(db.from("polls").delete().eq("id",b.dataset.pollDelete));await polls()}catch(e){alert(e.message)}});
}
async function savePoll(e){
 e.preventDefault();try{const labels=$("poll-options").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(labels.length<2)throw Error("선택지를 두 개 이상 입력해 주세요.");
 const {data:p}=await must(db.from("polls").insert({question:$("poll-question").value.trim(),ends_at:$("poll-end").value?new Date($("poll-end").value).toISOString():null,active:true,created_by:user.id}).select().single());
 await must(db.from("poll_options").insert(labels.map((label,i)=>({poll_id:p.id,label,sort_order:i}))));$("poll-form").reset();note("poll-msg","투표를 생성했습니다.");await polls()
 }catch(e){note("poll-msg","생성 실패: "+e.message)}}
async function market(){
 const {data}=await must(db.from("products").select("*").order("created_at",{ascending:false}).limit(200));
 $("market-list").innerHTML=(data||[]).map(p=>`<div class="entry"><b>${esc(p.name)}</b><small>${esc(p.category)} · ${Number(p.price).toLocaleString("ko-KR")}원 · 재고 ${p.stock} · ${p.is_active?"판매 중":"판매 중지"}</small><div class="entry-actions"><button class="btn" data-product-edit="${p.id}">수정</button><button class="btn danger" data-product-toggle="${p.id}" data-active="${p.is_active}">${p.is_active?"판매 중지":"판매 재개"}</button></div></div>`).join("")||"등록된 상품이 없습니다.";
 $("market-list").querySelectorAll("[data-product-edit]").forEach(b=>b.onclick=()=>{const p=data.find(x=>x.id===b.dataset.productEdit);$("product-id").value=p.id;$("product-name").value=p.name;$("product-category").value=p.category;$("product-description").value=p.description||"";$("product-price").value=p.price;$("product-image").value=p.image_url||"";$("product-stock").value=p.stock;$("product-active").checked=p.is_active;window.scrollTo({top:0,behavior:"smooth"})});
 $("market-list").querySelectorAll("[data-product-toggle]").forEach(b=>b.onclick=async()=>{try{await must(db.from("products").update({is_active:b.dataset.active!=="true",updated_at:new Date().toISOString()}).eq("id",b.dataset.productToggle));await market()}catch(e){alert("상품 상태 변경 실패: "+e.message)}});
 const {data:orders,error}=await db.from("orders").select("*,order_items(*)").order("created_at",{ascending:false}).limit(100);
 if(error){$("market-orders").textContent="주문 조회 실패: "+error.message;return}
 const labels={received:"접수",confirmed:"확인",preparing:"상품 준비",shipped:"배송 중",completed:"완료",cancelled:"취소"};
 $("market-orders").innerHTML=(orders||[]).map(o=>`<div class="entry"><b>주문 ${esc(o.id.slice(0,8))} · ${esc(o.buyer_name)}</b><small>${new Date(o.created_at).toLocaleString("ko-KR")} · ${esc(o.buyer_phone)} · ${Number(o.total_amount).toLocaleString("ko-KR")}원</small><p>${esc(o.shipping_address)}</p><p>${(o.order_items||[]).map(x=>`${esc(x.product_name)} × ${x.quantity}`).join("<br>")}</p><div class="row"><select data-order-status="${o.id}">${Object.entries(labels).map(([v,t])=>`<option value="${v}" ${o.status===v?"selected":""}>${t}</option>`).join("")}</select><button class="btn" data-order-save="${o.id}">상태 저장</button></div></div>`).join("")||"접수된 주문이 없습니다.";
 $("market-orders").querySelectorAll("[data-order-save]").forEach(b=>b.onclick=async()=>{const id=b.dataset.orderSave,status=$(`order-status-${id}`);const select=document.querySelector(`[data-order-status="${id}"]`);try{await must(db.from("orders").update({status:select.value}).eq("id",id));await market()}catch(e){alert("주문 상태 변경 실패: "+e.message)}});
}
async function saveMarket(e){
 e.preventDefault();try{
  const id=$("product-id").value,p={name:$("product-name").value.trim(),category:$("product-category").value,description:$("product-description").value.trim(),price:Number($("product-price").value),image_url:$("product-image").value.trim()||null,stock:Number($("product-stock").value),is_active:$("product-active").checked,updated_at:new Date().toISOString()};
  if(id)await must(db.from("products").update(p).eq("id",id));else await must(db.from("products").insert(p));
  $("market-form").reset();$("product-id").value="";$("product-active").checked=true;note("market-msg","상품을 저장했습니다.");await market()
 }catch(e){note("market-msg","저장 실패: "+e.message)}
}
async function newsletter(){
 const {data}=await must(db.from("newsletter_subscribers").select("email,status,created_at").order("created_at",{ascending:false}).limit(500));
 $("newsletter-list").innerHTML=(data||[]).map(x=>`<div class="entry">${esc(x.email)} <span class="pill">${esc(x.status)}</span><small>${new Date(x.created_at).toLocaleString("ko-KR")}</small></div>`).join("")||"구독자가 없습니다.";
}
async function live(){
 const {data}=await must(db.from("live_events").select("*").order("created_at",{ascending:false}).limit(100));
 $("live-event-select").innerHTML=(data||[]).map(x=>`<option value="${x.id}">${esc(x.title)} · ${esc(x.status)}</option>`).join("");
 $("live-admin-list").innerHTML=(data||[]).map(x=>`<div class="entry"><b>${esc(x.title)}</b><small>${esc(x.status)} · ${new Date(x.created_at).toLocaleString("ko-KR")}</small><div class="entry-actions"><button class="btn" data-live-status="${x.id}" data-status="live">라이브 시작</button><button class="btn" data-live-status="${x.id}" data-status="ended">종료</button><button class="btn danger" data-live-delete="${x.id}">삭제</button></div></div>`).join("")||"등록된 이벤트가 없습니다.";
 $("live-admin-list").querySelectorAll("[data-live-status]").forEach(b=>b.onclick=async()=>{try{await must(db.from("live_events").update({status:b.dataset.status,updated_at:new Date().toISOString()}).eq("id",b.dataset.liveStatus));await live()}catch(e){alert(e.message)}});
 $("live-admin-list").querySelectorAll("[data-live-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("라이브 이벤트를 삭제할까요?"))return;try{await must(db.from("live_events").delete().eq("id",b.dataset.liveDelete));await live()}catch(e){alert(e.message)}});
}
async function saveLiveEvent(e){
 e.preventDefault();try{const {data}=await must(db.from("live_events").insert({title:$("live-title").value.trim(),summary:$("live-summary").value.trim(),status:$("live-status").value,created_by:user.id}).select().single());$("live-event-form").reset();note("live-event-msg","라이브 이벤트를 등록했습니다.");await audit("create","live_event",data.id);await live()}catch(e){note("live-event-msg","이벤트 등록 실패: "+e.message)}
}
async function saveLiveUpdate(e){
 e.preventDefault();try{await must(db.from("live_updates").insert({event_id:$("live-event-select").value,body:$("live-update-body").value.trim(),status:$("live-update-status").value,created_by:user.id}));$("live-update-form").reset();note("live-update-msg","타임라인 업데이트를 등록했습니다.");await live()}catch(e){note("live-update-msg","업데이트 등록 실패: "+e.message)}
}
async function activity(){
 const {data}=await must(db.from("editorial_activity").select("*").order("created_at",{ascending:false}).limit(100));
 $("activity-list").innerHTML=(data||[]).map(x=>`<div class="entry"><b>${esc(x.action)} · ${esc(x.entity_type)}</b><small>${new Date(x.created_at).toLocaleString("ko-KR")} · ${esc(x.actor_id||"system")}</small><pre style="white-space:pre-wrap">${esc(JSON.stringify(x.details||{}))}</pre></div>`).join("")||"활동 기록이 없습니다.";
}
async function init(){
 if(!window.supabase||!C.SUPABASE_URL||!C.SUPABASE_ANON_KEY)throw Error("config.js의 Supabase 설정을 확인해 주세요.");
 db=window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY);
 $("loginform").onsubmit=async e=>{e.preventDefault();note("loginmsg","로그인 중…");try{const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)throw error;user=data.user;await openDashboard()}catch(e){note("loginmsg","로그인 실패: "+e.message)}};
 $("logout").onclick=async()=>{await db.auth.signOut();location.reload()};
 $("article-form").onsubmit=saveArticle;$("article-reset").onclick=resetArticle;
 $("reporter-form").onsubmit=saveReporter;$("content-form").onsubmit=async e=>{e.preventDefault();try{const id=$("content-id").value,status=$("content-status").value,p={content_type:$("content-type").value,title:$("content-title").value.trim(),summary:$("content-summary").value.trim(),body:$("content-body").value,image_url:$("content-image").value.trim()||null,content_url:$("content-url").value.trim()||null,article_id:$("content-article").value.trim()||null,status,created_by:user.id,updated_at:new Date().toISOString(),published_at:status==="published"?new Date().toISOString():null};if(id)await must(db.from("content_items").update(p).eq("id",id));else await must(db.from("content_items").insert(p));$("content-form").reset();$("content-id").value="";note("content-msg","콘텐츠를 저장했습니다.");await content()}catch(e){note("content-msg","저장 실패: "+e.message)}};
 $("content-reset").onclick=()=>{$("content-form").reset();$("content-id").value=""};
 $("poll-form").onsubmit=savePoll;$("market-form").onsubmit=saveMarket;$("product-reset").onclick=()=>{$("market-form").reset();$("product-id").value="";$("product-active").checked=true};$("live-event-form").onsubmit=saveLiveEvent;$("live-update-form").onsubmit=saveLiveUpdate;
 document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>tabs(b.dataset.tab));
 const {data:{session}}=await db.auth.getSession();if(session){user=session.user;await openDashboard()}
}
async function openDashboard(){
 const {data:p,error}=await db.from("profiles").select("role,display_name").eq("id",user.id).single();
 if(error)throw error;role=p.role;if(!["admin","editor","reporter"].includes(role)){await db.auth.signOut();throw Error("뉴스룸 권한이 없는 계정입니다.")}
 $("login").hidden=true;$("dashboard").hidden=false;$("role-label").textContent=`${p.display_name||"뉴스룸 사용자"} · ${role}`;
 if(role==="reporter"){["reporters","comments","tips","polls","market","newsletter","live","activity"].forEach(t=>{const b=document.querySelector(`[data-tab="${t}"]`);if(b)b.hidden=true});$("article-mode").innerHTML='<option value="draft">임시 저장</option><option value="submitted">편집 검토 요청</option>'}
 else if(role==="editor"){$("market-form").hidden=true;$("reporter-form").hidden=true}
 await tabs("articles");if(role!=="reporter")await reporters()
}
document.addEventListener("DOMContentLoaded",()=>init().catch(e=>{console.error(e);note("loginmsg",e.message)}));
})();