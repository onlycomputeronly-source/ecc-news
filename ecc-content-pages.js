(() => {
"use strict";
const C=window.ECC_CONFIG||{};
const ready=!!(window.supabase && C.SUPABASE_URL?.startsWith('https://') && C.SUPABASE_ANON_KEY && !C.SUPABASE_ANON_KEY.includes('YOUR_'));
const db=ready?window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TYPES={
 photo:{title:'ECC PHOTO',sub:'현장의 순간을 사진으로 기록합니다.',type:'photo',kind:'사진 뉴스',cta:'사진 원본 보기'},
 video:{title:'ECC VIDEO',sub:'영상으로 주요 뉴스와 취재 현장을 전합니다.',type:'video',kind:'영상 뉴스',cta:'영상 보기'},
 graphic:{title:'ECC GRAPHIC',sub:'숫자와 자료를 인포그래픽으로 전달합니다.',type:'graphic',kind:'그래픽 뉴스',cta:'그래픽 보기'},
 issue:{title:'ECC ISSUE',sub:'주요 현안과 관련 보도를 주제별로 모아봅니다.',type:'issue',kind:'주요 이슈',cta:'관련 자료 보기'},
 special:{title:'ECC SPECIAL',sub:'기획·심층 보도를 한곳에서 살펴봅니다.',type:'special',kind:'기획 보도',cta:'콘텐츠 보기'}
};
let rows=[],page=1;const PAGE_SIZE=9;
function date(v){if(!v)return '';const d=new Date(v);return Number.isNaN(d.getTime())?'':d.toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric'})}
function normalUrl(raw){try{const u=new URL(raw,location.href);return ['http:','https:'].includes(u.protocol)?u.href:null}catch{return null}}
function videoEmbed(raw){
 const url=normalUrl(raw);if(!url)return null;
 try{const u=new URL(url);let id='';
  if(u.hostname==='youtu.be') id=u.pathname.split('/').filter(Boolean)[0]||'';
  else if(['youtube.com','www.youtube.com','m.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(u.hostname)) id=u.searchParams.get('v')||u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1]||'';
  if(id && /^[A-Za-z0-9_-]{6,20}$/.test(id)) return {kind:'embed',src:`https://www.youtube-nocookie.com/embed/${id}`};
  if(['vimeo.com','www.vimeo.com'].includes(u.hostname)){const m=u.pathname.match(/\/(\d+)/);if(m)return {kind:'embed',src:`https://player.vimeo.com/video/${m[1]}`};}
  if(/\.(mp4|webm|ogg)(?:$|\?)/i.test(u.href))return {kind:'video',src:u.href};
  return {kind:'link',src:u.href};
 }catch{return null}
}
function media(x,type){
 const image=normalUrl(x.image_url);
 if(type==='video'){
  const v=videoEmbed(x.content_url);
  if(v?.kind==='embed')return `<div class="ecc-media"><iframe src="${esc(v.src)}" title="${esc(x.title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
  if(v?.kind==='video')return `<div class="ecc-media"><video controls preload="metadata" ${image?`poster="${esc(image)}"`:''}><source src="${esc(v.src)}"></video></div>`;
  return `<div class="ecc-cover">${image?`<img src="${esc(image)}" alt="${esc(x.title)}" loading="lazy">`:'ECC VIDEO'}</div>`;
 }
 if(image)return `<div class="ecc-cover ${type==='photo'?'ecc-cover-photo':''}"><img src="${esc(image)}" alt="${esc(x.title)}" loading="lazy"></div>`;
 return `<div class="ecc-cover ecc-cover-empty">${esc(type.toUpperCase())}</div>`;
}
function card(x,type){
 const href=x.article_id?`article.html?id=${encodeURIComponent(x.article_id)}`:null;
 const contentLink=normalUrl(x.content_url);
 let action='';
 if(href)action+=`<a class="ecc-card-link" href="${href}">연결 기사 읽기 ↗</a>`;
 if(contentLink && type!=='video')action+=`<a class="ecc-card-link" href="${esc(contentLink)}" target="_blank" rel="noopener noreferrer">${TYPES[type].cta} ↗</a>`;
 return `<article class="ecc-card ${type==='photo'?'ecc-photo-card':''}">${media(x,type)}<div class="ecc-card-body"><span class="ecc-tag">${TYPES[type].kind}</span><h2>${href?`<a href="${href}">${esc(x.title)}</a>`:esc(x.title)}</h2>${x.summary?`<p class="ecc-summary">${esc(x.summary)}</p>`:''}${x.body?`<p class="ecc-body">${esc(x.body)}</p>`:''}<div class="ecc-card-foot"><time>${date(x.published_at||x.created_at)}</time><div>${action}</div></div></div></article>`;
}
function render(){
 const type=document.body.dataset.contentType,filtered=rows.filter(x=>{const q=($('ecc-search')?.value||'').trim().toLowerCase();return !q||[x.title,x.summary,x.body].some(v=>String(v||'').toLowerCase().includes(q))});
 const total=Math.ceil(filtered.length/PAGE_SIZE);page=Math.max(1,Math.min(page,total||1));
 const list=$('ecc-content-list');
 list.innerHTML=filtered.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE).map(x=>card(x,type)).join('')||`<div class="ecc-empty"><b>아직 공개된 콘텐츠가 없습니다.</b><p>편집국에서 콘텐츠를 등록하면 이곳에 표시됩니다.</p></div>`;
 const pager=$('ecc-pager');
 if(total<=1){pager.innerHTML='';return}
 let html=`<button data-page="${page-1}" ${page===1?'disabled':''}>이전</button>`;
 for(let i=1;i<=total;i++)html+=`<button data-page="${i}" class="${i===page?'active':''}" ${i===page?'aria-current="page"':''}>${i}</button>`;
 html+=`<button data-page="${page+1}" ${page===total?'disabled':''}>다음</button>`;pager.innerHTML=html;
 pager.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{page=Number(b.dataset.page);render();window.scrollTo({top:260,behavior:'smooth'})}));
}
async function init(){
 const type=document.body.dataset.contentType||'special',meta=TYPES[type]||TYPES.special;
 document.title=`${meta.title} | 전자중앙통신`;$('ecc-title').textContent=meta.title;$('ecc-subtitle').textContent=meta.sub;
 $('ecc-search-form').addEventListener('submit',e=>{e.preventDefault();page=1;render()});
 $('ecc-search').addEventListener('input',()=>{page=1;render()});
 if(!db){$('ecc-content-list').innerHTML='<div class="ecc-error">Supabase 연결 설정을 확인해 주세요. config.js의 URL과 공개 키가 필요합니다.</div>';return}
 try{
  const {data,error}=await db.from('content_items').select('id,content_type,title,summary,body,image_url,content_url,article_id,created_at,published_at').eq('content_type',meta.type).eq('status','published').order('published_at',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false}).limit(300);
  if(error)throw error;
  rows=data||[];
  if(type==='issue')$('ecc-count-label').textContent=`편집국이 공개한 주요 이슈 ${rows.length}건`;
  else $('ecc-count-label').textContent=`공개 콘텐츠 ${rows.length}건`;
  render();
 }catch(e){$('ecc-content-list').innerHTML=`<div class="ecc-error">콘텐츠를 불러오지 못했습니다.<br><small>${esc(e.message)}</small></div>`}
}
document.addEventListener('DOMContentLoaded',init);
})();
