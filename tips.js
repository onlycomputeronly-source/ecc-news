(() => {
const C=window.ECC_CONFIG||{},db=window.supabase?.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
document.addEventListener("DOMContentLoaded",()=>{
 $("tip-form").onsubmit=async e=>{e.preventDefault();$("tip-msg").textContent="접수 중…";
 if(!db){$("tip-msg").textContent="Supabase 설정을 확인해 주세요.";return}
 const anonymous=$("tip-anon").checked;
 const payload={title:$("tip-title").value.trim(),body:$("tip-body").value.trim(),sender_name:anonymous?"익명":$("tip-name").value.trim()||"익명",contact:anonymous?"":$("tip-contact").value.trim()};
 const {error}=await db.from("news_tips").insert(payload);
 $("tip-msg").textContent=error?"제보 접수 실패: "+error.message:"제보가 정상적으로 접수되었습니다. 편집국에서 검토하겠습니다.";
 $("tip-msg").style.color=error?"#c92535":"#16734a";if(!error)$("tip-form").reset();
 };
});
})();