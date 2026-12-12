(() => {
"use strict";
const C=window.ECC_CONFIG||{};const ready=!!(window.supabase&&C.SUPABASE_URL?.startsWith('https://')&&C.SUPABASE_ANON_KEY&&!C.SUPABASE_ANON_KEY.includes('YOUR_'));
const db=ready?window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id);
const msg=(t,bad=false)=>{const e=$('auth-message');if(e){e.textContent=t;e.classList.toggle('error',bad)}};
const base=location.origin+location.pathname.replace(/[^/]*$/,'');
const safeNext=()=>{const raw=new URLSearchParams(location.search).get('next')||'index.html';return /^[a-zA-Z0-9_-]+\.html(?:\?.*)?$/.test(raw)?raw:'index.html'};
function toggle(id,show){const e=$(id);if(e)e.hidden=!show}
async function init(){
 if(!db){msg('Supabase 설정을 확인해 주세요. config.js의 URL과 공개 키가 필요합니다.',true);return}
 const page=document.body.dataset.authPage;
 if(page==='signup'){
  $('signup-form').addEventListener('submit',async e=>{e.preventDefault();msg('가입 정보를 확인하고 있습니다.');const display=$('display-name').value.trim(),email=$('email').value.trim(),password=$('password').value,confirm=$('password-confirm').value;
   if(password.length<8){msg('비밀번호는 8자 이상 입력해 주세요.',true);return}if(password!==confirm){msg('비밀번호 확인이 일치하지 않습니다.',true);return}
   try{const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:base+'index.html',data:{display_name:display}}});if(error)throw error;
    $('signup-form').reset();msg(data.session?'회원가입이 완료되었습니다.':'가입 요청이 접수되었습니다. 이메일 인증을 완료한 뒤 로그인해 주세요.');
   }catch(err){msg('회원가입 실패: '+err.message,true)}
  });
 }
 if(page==='login'){
  $('login-form').addEventListener('submit',async e=>{e.preventDefault();msg('로그인 중…');try{const {error}=await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)throw error;location.href=safeNext()}catch(err){msg('로그인 실패: '+err.message,true)}});
 }
 if(page==='reset'){
  const hash=new URLSearchParams(location.hash.replace(/^#/,' '));
  const query=new URLSearchParams(location.search);
  const isRecovery=query.get('type')==='recovery'||location.hash.includes('type=recovery');
  if(isRecovery){toggle('reset-request-panel',false);toggle('reset-password-panel',true);msg('새 비밀번호를 설정해 주세요.');}
  $('reset-request-form').addEventListener('submit',async e=>{e.preventDefault();msg('재설정 메일을 보내는 중…');try{const {error}=await db.auth.resetPasswordForEmail($('reset-email').value.trim(),{redirectTo:base+'reset-password.html?type=recovery'});if(error)throw error;msg('비밀번호 재설정 메일을 보냈습니다. 받은 편지함을 확인해 주세요.')}catch(err){msg('메일 전송 실패: '+err.message,true)}});
  $('reset-password-form').addEventListener('submit',async e=>{e.preventDefault();const p=$('new-password').value;if(p.length<8){msg('비밀번호는 8자 이상 입력해 주세요.',true);return}if(p!==$('new-password-confirm').value){msg('비밀번호 확인이 일치하지 않습니다.',true);return}try{const {error}=await db.auth.updateUser({password:p});if(error)throw error;msg('비밀번호가 변경되었습니다. 로그인 페이지로 이동합니다.');setTimeout(()=>location.href='login.html',1000)}catch(err){msg('비밀번호 변경 실패: '+err.message,true)}});
  db.auth.onAuthStateChange((event)=>{if(event==='PASSWORD_RECOVERY'){toggle('reset-request-panel',false);toggle('reset-password-panel',true);msg('새 비밀번호를 설정해 주세요.')}});
 }
 if(page==='mypage'){
  const {data:{session}}=await db.auth.getSession();if(!session){location.href='login.html?next=mypage.html';return}
  $('account-email').textContent=session.user.email||'';
  const {data:profile,error}=await db.from('profiles').select('display_name,role').eq('id',session.user.id).maybeSingle();
  if(error){msg('회원 정보를 불러오지 못했습니다: '+error.message,true);return}
  if(!profile){msg('회원 프로필이 아직 생성되지 않았습니다. Supabase 회원 인증용 SQL을 먼저 실행했는지 확인해 주세요.',true);return}
  $('display-name').value=profile.display_name||'';
  const roles={reader:'일반 회원',reporter:'기자',editor:'편집자',admin:'관리자'};$('account-role').textContent=roles[profile.role]||profile.role;
  $('profile-form').addEventListener('submit',async e=>{e.preventDefault();try{const {error}=await db.from('profiles').update({display_name:$('display-name').value.trim()}).eq('id',session.user.id);if(error)throw error;msg('회원 정보를 저장했습니다.')}catch(err){msg('저장 실패: '+err.message,true)}});
  $('mypage-logout').addEventListener('click',async()=>{await db.auth.signOut();location.href='index.html'});
 }
}
document.addEventListener('DOMContentLoaded',()=>init().catch(e=>msg(e.message,true)));
})();
