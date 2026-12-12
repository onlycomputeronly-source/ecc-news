(() => {
const C=window.ECC_CONFIG||{},db=window.supabase?.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
document.addEventListener("DOMContentLoaded",()=>{
 $("newsletter-form").onsubmit=async e=>{e.preventDefault();$("newsletter-msg").textContent="신청 중…";if(!db){$("newsletter-msg").textContent="Supabase 설정을 확인해 주세요.";return}
 const email=$("newsletter-email").value.trim().toLowerCase();
 const {error}=await db.from("newsletter_subscribers").insert({email,status:"pending",consent_at:new Date().toISOString()});
 $("newsletter-msg").textContent=error?(error.code==="23505"?"이미 구독 신청된 이메일입니다.": "구독 신청 실패: "+error.message):"구독 신청이 접수되었습니다. 실제 뉴스레터 발송과 이메일 확인은 별도 메일 서비스 연결 후 제공됩니다.";
 $("newsletter-msg").style.color=error?"#c92535":"#16734a";if(!error)$("newsletter-form").reset();
 };
});
})();