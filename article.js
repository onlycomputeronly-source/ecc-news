(() => {
  "use strict";

  const C = window.ECC_CONFIG || {};
  const configured = !!(
    window.supabase &&
    typeof C.SUPABASE_URL === "string" &&
    C.SUPABASE_URL.startsWith("https://") &&
    C.SUPABASE_ANON_KEY &&
    !String(C.SUPABASE_ANON_KEY).includes("YOUR_")
  );
  const db = configured
    ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY)
    : null;

  const $ = (id) => document.getElementById(id);
  const BOOK_KEY = "ecc_bookmarks_v1";
  const LIKE_KEY = "ecc_article_likes_v1";
  let currentArticle = null;

  function showMessage(message, isError = false) {
    const el = $("message");
    if (!el) return;
    el.textContent = message;
    el.style.color = isError ? "#c92535" : "#64748b";
  }

  function readStore(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      return value ?? fallback;
    } catch (err) {
      console.error("ECC local storage read error:", err);
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.error("ECC local storage write error:", err);
      showMessage("브라우저 저장 기능을 사용할 수 없습니다. 시크릿 모드나 저장공간 설정을 확인해 주세요.", true);
      return false;
    }
  }

  function bookmarkIds() {
    const value = readStore(BOOK_KEY, []);
    return Array.isArray(value) ? value.map(String) : [];
  }

  function likedIds() {
    const value = readStore(LIKE_KEY, []);
    return Array.isArray(value) ? value.map(String) : [];
  }

  function renderActionState() {
    if (!currentArticle) return;
    const id = String(currentArticle.id);
    const saved = bookmarkIds().includes(id);
    const liked = likedIds().includes(id);

    $("bookmark").classList.toggle("on", saved);
    $("bookmark").textContent = saved ? "★ 북마크 저장됨" : "☆ 북마크";
    $("like").classList.toggle("on", liked);
    $("like").textContent = liked ? "♥ 공감 취소" : "♡ 공감";
    $("likeCount").textContent = liked ? "1" : "0";
  }

  function toggleBookmark() {
    if (!currentArticle) return;
    const id = String(currentArticle.id);
    const ids = bookmarkIds();
    const saved = ids.includes(id);
    const next = saved ? ids.filter((x) => x !== id) : [...ids, id];
    if (!writeStore(BOOK_KEY, next)) return;
    renderActionState();
    showMessage(saved ? "북마크에서 삭제했습니다." : "이 기사를 북마크에 저장했습니다.");
  }

  function toggleLike() {
    if (!currentArticle) return;
    const id = String(currentArticle.id);
    const ids = likedIds();
    const liked = ids.includes(id);
    const next = liked ? ids.filter((x) => x !== id) : [...ids, id];
    if (!writeStore(LIKE_KEY, next)) return;
    renderActionState();
    showMessage(liked ? "공감을 취소했습니다." : "이 기사에 공감했습니다.");
  }

  async function copyLink() {
    const url = window.location.href;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        const field = document.createElement("textarea");
        field.value = url;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        field.setSelectionRange(0, field.value.length);
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("브라우저에서 복사를 허용하지 않았습니다.");
      }
      showMessage("기사 링크를 클립보드에 복사했습니다.");
    } catch (err) {
      console.error("ECC copy error:", err);
      showMessage("자동 복사에 실패했습니다. 주소창의 기사 주소를 직접 복사해 주세요.", true);
    }
  }

  async function shareArticle() {
    if (!currentArticle) return;
    const shareData = {
      title: currentArticle.title || "전자중앙통신 기사",
      text: currentArticle.summary || currentArticle.title || "",
      url: window.location.href
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        showMessage("공유 창을 열었습니다.");
        return;
      } catch (err) {
        // 사용자가 공유 창을 닫은 경우에는 링크 복사로 대체하지 않는다.
        if (err && err.name === "AbortError") return;
        console.warn("Web Share API unavailable; falling back to copy.", err);
      }
    }
    await copyLink();
  }

  function bindActions() {
    $("bookmark").addEventListener("click", toggleBookmark);
    $("like").addEventListener("click", toggleLike);
    $("share").addEventListener("click", shareArticle);
    $("copy").addEventListener("click", copyLink);
  }

  function renderArticle(a) {
    currentArticle = a;
    document.title = `${a.title || "기사"} | 전자중앙통신`;

    const created = a.created_at ? new Date(a.created_at).toLocaleString("ko-KR") : "";
    const views = Number(a.views || 0);
    const image = a.cover_url
      ? `<img class="cover" src="${escapeHtml(a.cover_url)}" alt="${escapeHtml(a.title || "기사 이미지")}" loading="lazy">`
      : "";

    $("content").innerHTML = `
      <small class="cat">${escapeHtml(a.category || "종합")}</small>
      <h1>${escapeHtml(a.title || "")}</h1>
      <p class="summary">${escapeHtml(a.summary || "")}</p>
      <div class="meta">${escapeHtml(a.author_name || "전자중앙통신")} · ${escapeHtml(created)} · 조회 ${views.toLocaleString("ko-KR")}</div>
      ${image}
      <div class="body">${escapeHtml(a.body || "").replace(/\r\n/g, "\n")}</div>
    `;
    $("actions").hidden = false;
    renderActionState();
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
  }

  async function loadRelated(a) {
    if (!db || !a.category) return;
    const { data, error } = await db
      .from("articles")
      .select("id,title,category")
      .eq("status", "published")
      .eq("category", a.category)
      .neq("id", a.id)
      .order("created_at", { ascending: false })
      .limit(4);

    if (error) {
      console.warn("ECC related articles:", error.message);
      return;
    }
    if (data && data.length) {
      $("related").hidden = false;
      $("relatedList").innerHTML = data.map((item) =>
        `<a href="article.html?id=${encodeURIComponent(item.id)}">[${escapeHtml(item.category)}] ${escapeHtml(item.title)}　›</a>`
      ).join("");
    }
  }

  async function loadArticle() {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) {
      $("content").textContent = "기사 주소에 기사 ID가 없습니다.";
      return;
    }
    if (!db) {
      $("content").textContent = "Supabase 연결 설정을 확인해 주세요. config.js를 불러오지 못했습니다.";
      return;
    }

    const { data, error } = await db
      .from("articles")
      .select("*")
      .eq("id", id)
      .eq("status", "published")
      .single();

    if (error || !data) {
      console.error("ECC article load error:", error);
      $("content").textContent = `기사를 불러오지 못했습니다${error?.message ? ": " + error.message : "."}`;
      return;
    }

    renderArticle(data);
    $("actions").hidden = false;

    // 기존 조회수 RPC를 그대로 사용하며 실패해도 독자 기능은 계속 작동한다.
    try {
      await db.rpc("increment_article_views", { article_id_input: id });
    } catch (err) {
      console.warn("ECC view count update failed:", err);
    }

    await loadRelated(data);
  }

  document.addEventListener("DOMContentLoaded", () => {
    // 버튼 이벤트를 데이터 조회와 분리해 바인딩한다.
    bindActions();
    loadArticle().catch((err) => {
      console.error("ECC article initialization error:", err);
      showMessage("페이지 초기화 중 오류가 발생했습니다. 새로고침 후 다시 시도해 주세요.", true);
    });
  });
})();