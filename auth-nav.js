(() => {
  const C=window.ECC_CONFIG||{};
  const target=document.getElementById('member-nav');
  if(!target || !window.supabase || !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY) return;
  const db=window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const render= user => {
    target.innerHTML = user
      ? `<a href="mypage.html">마이페이지</a><button type="button" id="ecc-nav-logout" class="ecc-nav-button">로그아웃</button>`
      : `<a href="login.html">로그인</a><a href="signup.html">회원가입</a>`;
    const b=document.getElementById('ecc-nav-logout');
    if(b) b.addEventListener('click',async()=>{await db.auth.signOut();location.href='index.html'});
  };
  db.auth.getSession().then(({data})=>render(data.session?.user||null));
  db.auth.onAuthStateChange((_event,session)=>render(session?.user||null));
})();
