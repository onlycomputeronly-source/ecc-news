const C=window.ECC_CONFIG||{},ok=C.SUPABASE_URL?.startsWith("https://")&&C.SUPABASE_ANON_KEY&&!C.SUPABASE_ANON_KEY.includes("YOUR_"),db=ok?supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY):null,$=id=>document.getElementById(id),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let user=null;function note(id,t){$(id).textContent=t}function resetArticleForm() {
  const form = document.getElementById("articleform");

  form.querySelectorAll("input").forEach(input => {
    if (input.type === "checkbox") {
      input.checked = false;
    } else {
      input.value = "";
    }
  });

  form.querySelectorAll("textarea").forEach(input => {
    input.value = "";
  });

  document.getElementById("articleid").value = "";
  document.getElementById("category").selectedIndex = 0;
  document.getElementById("status").value = "draft";

  document.getElementById("formtitle").textContent = "새 기사 작성";
  document.getElementById("formmsg").textContent = "";
}
async function stats(){let {data}=await db.from("articles").select("status");data=data||[];$("total").textContent=data.length;$("published").textContent=data.filter(x=>x.status==="published").length;$("drafts").textContent=data.filter(x=>x.status==="draft").length}
async function list(){let {data,error}=await db.from("articles").select("id,title,category,status,created_at").order("created_at",{ascending:false}).limit(100);if(error){$("list").textContent=error.message;return}$("list").innerHTML=data.map(a=>`<div class="entry"><strong>${esc(a.title)}</strong><small>${esc(a.category)} · ${a.status==="published"?"발행":"임시 저장"} · ${new Date(a.created_at).toLocaleDateString("ko-KR")}</small><button data-edit="${a.id}" class="light">수정</button><button data-del="${a.id}" class="del">삭제</button></div>`).join("")||"기사가 없습니다.";document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>edit(b.dataset.edit));document.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>del(b.dataset.del));await stats()}
async function edit(id){let {data:a,error}=await db.from("articles").select("*").eq("id",id).single();if(error)return note("formmsg",error.message);$("articleid").value=a.id;$("title").value=a.title;$("summary").value=a.summary||"";$("category").value=a.category;$("status").value=a.status;$("body").value=a.body;$("featured").checked=a.is_featured;$("formtitle").textContent="기사 수정";scrollTo({top:0,behavior:"smooth"})}
async function del(id){if(!confirm("이 기사를 삭제할까요?"))return;let {error}=await db.from("articles").delete().eq("id",id);if(error)alert(error.message);else list()}
async function show(){ $("login").hidden=true;$("dashboard").hidden=false;await list();await breakingState()}
async function breakingState(){let {data}=await db.from("breaking_news").select("*").eq("active",true).order("created_at",{ascending:false}).limit(1);note("breakingmsg",data?.[0]?"현재 속보: "+data[0].text:"현재 게시 중인 속보가 없습니다.")}
document.addEventListener("DOMContentLoaded",async()=>{if(!db){note("loginmsg","config.js에 Supabase URL과 anon key를 먼저 입력하세요.");return}let {data:{session}}=await db.auth.getSession();if(session){user=session.user;show()}$("loginform").onsubmit=async e=>{e.preventDefault();note("loginmsg","로그인 중…");let {data,error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});if(error)return note("loginmsg",error.message);user=data.user;show()};$("logout").onclick=async()=>{await db.auth.signOut();location.reload()};$("reset").onclick = resetArticleForm;$("articleform").onsubmit=async e=>{e.preventDefault();note("formmsg","저장 중…");try{let id=$("articleid").value,file=$("image").files[0],cover_url=null;if(file){if(file.size>5*1024*1024)throw Error("이미지는 5MB 이하로 등록하세요.");let ext=(file.name.split(".").pop()||"jpg").toLowerCase(),path=`${user.id}/${crypto.randomUUID()}.${ext}`;let up=await db.storage.from("article-images").upload(path,file);if(up.error)throw up.error;cover_url=db.storage.from("article-images").getPublicUrl(path).data.publicUrl}let payload={title:$("title").value.trim(),summary:$("summary").value.trim(),category:$("category").value,status:$("status").value,body:$("body").value,author_id:user.id,author_name:user.user_metadata?.name||user.email,is_featured:$("featured").checked,updated_at:new Date().toISOString()};if(cover_url)payload.cover_url=cover_url;if(payload.is_featured){let clear=await db.from("articles").update({is_featured:false}).eq("is_featured",true);if(clear.error)throw clear.error}let res=id?await db.from("articles").update(payload).eq("id",id):await db.from("articles").insert(payload);if(res.error)throw res.error;note("formmsg","저장되었습니다.");resetArticleForm();await list()}catch(err){note("formmsg","저장 실패: "+err.message)}};$("breakingform").onsubmit=async e=>{e.preventDefault();let off=await db.from("breaking_news").update({active:false}).eq("active",true);if(off.error)return note("breakingmsg",off.error.message);let ins=await db.from("breaking_news").insert({text:$("breakingtext").value.trim(),active:true,created_by:user.id});note("breakingmsg",ins.error?ins.error.message:"속보를 게시했습니다.");$("breakingtext").value="";breakingState()};$("clearbreaking").onclick=async()=>{let {error}=await db.from("breaking_news").update({active:false}).eq("active",true);note("breakingmsg",error?error.message:"속보를 해제했습니다.");breakingState()}});
