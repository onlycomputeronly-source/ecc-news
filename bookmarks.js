(() => {
  "use strict";
  const C = window.ECC_CONFIG || {};
  const configured = !!(window.supabase && C.SUPABASE_URL?.startsWith("https://") && C.SUPABASE_ANON_KEY);
  const db = configured ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;
  const KEY = "ecc_bookmarks_v1";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

  function ids() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(v) ? [...new Set(v.map(String))] : [];
    } catch (e) {
      console.error(e);
      return [];
    }
  }

  async function load() {
    const saved = ids();
    if (!saved.length) {
      $("saved").textContent = "아직 북마크한 기사가 없습니다. 기사 페이지에서 ☆ 북마크를 눌러 저장해 주세요.";
      return;
    }
    if (!db) {
      $("saved").textContent = "Supabase 연결 설정을 확인해 주세요.";
      return;
    }

    const { data, error } = await db.from("articles")
      .select("id,title,summary,category,cover_url,author_name,created_at")
      .in("id", saved)
      .eq("status", "published");

    if (error) {
      console.error("ECC bookmark load error:", error);
      $("saved").textContent = "북마크 목록을 불러오지 못했습니다: " + error.message;
      return;
    }

    const rows = data || [];
    const ordered = saved.map(id => rows.find(row => String(row.id) === id)).filter(Boolean);
    if (!ordered.length) {
      $("saved").textContent = "저장된 공개 기사가 없습니다.";
      return;
    }

    $("saved").innerHTML = ordered.map(a => `
      <article class="item">
        <div class="thumb">${a.cover_url ? `<img src="${esc(a.cover_url)}" alt="">` : "ECC"}</div>
        <div>
          <small class="cat">${esc(a.category)}</small>
          <h3><a href="article.html?id=${encodeURIComponent(a.id)}">${esc(a.title)}</a></h3>
          <div class="meta">${esc(a.author_name || "전자중앙통신")} · ${a.created_at ? new Date(a.created_at).toLocaleDateString("ko-KR") : ""}</div>
        </div>
        <button class="remove" type="button" data-id="${esc(a.id)}">삭제</button>
      </article>
    `).join("");

    $("saved").querySelectorAll("button[data-id]").forEach(button => {
      button.addEventListener("click", () => {
        const next = ids().filter(id => id !== button.dataset.id);
        try {
          localStorage.setItem(KEY, JSON.stringify(next));
          load();
        } catch (e) {
          $("saved").textContent = "북마크를 삭제하지 못했습니다: " + e.message;
        }
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    load().catch(err => {
      console.error(err);
      $("saved").textContent = "북마크 페이지 오류: " + err.message;
    });
  });
})();