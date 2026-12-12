(()=>{
const C=window.ECC_CONFIG||{},db=window.supabase?.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY),$=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const won=n=>Number(n||0).toLocaleString("ko-KR")+"원";
let products=[],category="전체",cart=JSON.parse(localStorage.getItem("ecc_market_cart")||"[]");
function cartSave(){localStorage.setItem("ecc_market_cart",JSON.stringify(cart));$("cart-count").textContent=cart.reduce((n,x)=>n+x.qty,0)}
function render(){
 const q=$("shop-search").value.trim().toLowerCase();
 const list=products.filter(p=>(category==="전체"||p.category===category)&&(!q||`${p.name} ${p.description||""}`.toLowerCase().includes(q)));
 $("product-heading").textContent=category==="전체"?"전체 상품":category;
 $("product-grid").innerHTML=list.map(p=>`<article class="product-card"><img src="${esc(p.image_url||"")}" alt="${esc(p.name)}" onerror="this.style.visibility='hidden'"><div class="product-info"><div class="product-category">${esc(p.category)}</div><div class="product-name">${esc(p.name)}</div><div class="product-price">${won(p.price)}</div><p class="product-desc">${esc(p.description||"")}</p><button class="shop-btn" data-add="${p.id}" ${p.stock<=0?"disabled":""}>${p.stock<=0?"품절":"장바구니 담기"}</button></div></article>`).join("")||'<div class="shop-empty" style="grid-column:1/-1">등록된 상품이 없습니다. 상품 준비 중입니다.</div>';
 document.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{const p=products.find(x=>x.id===b.dataset.add);const row=cart.find(x=>x.id===p.id);if(row)row.qty=Math.min(row.qty+1,p.stock);else cart.push({id:p.id,name:p.name,price:p.price,qty:1,stock:p.stock});cartSave();b.textContent="담았습니다";setTimeout(()=>b.textContent="장바구니 담기",900)});
}
function setCategory(c){category=c;document.querySelectorAll("[data-category]").forEach(b=>b.classList.toggle("active",b.dataset.category===c));render()}
function renderCart(){
 $("cart-lines").innerHTML=cart.map(x=>`<div class="cart-line"><span>${esc(x.name)}<br><small>${won(x.price)} × ${x.qty}</small></span><span><button class="shop-btn light" data-qty="${x.id}" data-delta="-1">−</button> <button class="shop-btn light" data-qty="${x.id}" data-delta="1">+</button> <button class="shop-btn light" data-remove="${x.id}">삭제</button></span></div>`).join("")||'<p class="muted-shop">장바구니가 비어 있습니다.</p>';
 $("cart-total").textContent="합계 "+won(cart.reduce((n,x)=>n+x.price*x.qty,0));
 document.querySelectorAll("[data-qty]").forEach(b=>b.onclick=()=>{const x=cart.find(x=>x.id===b.dataset.qty);x.qty=Math.max(0,Math.min(x.stock,x.qty+Number(b.dataset.delta)));cart=cart.filter(x=>x.qty>0);cartSave();renderCart()});
 document.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{cart=cart.filter(x=>x.id!==b.dataset.remove);cartSave();renderCart()});
}
const modal=(id,on)=>$(id).classList.toggle("open",on);
async function load(){
 if(!db){$("product-grid").innerHTML='<div class="shop-empty">Supabase 설정을 확인해 주세요.</div>';return}
 const {data,error}=await db.from("products").select("id,name,description,category,price,image_url,stock,is_active").eq("is_active",true).order("created_at",{ascending:false});
 if(error){$("product-grid").innerHTML='<div class="shop-empty">상품 정보를 불러오지 못했습니다. 관리자가 상품 테이블을 설정해야 합니다.</div>';return}
 products=(data||[]).filter(p=>p.stock>0||p.is_active);render();
}
async function checkout(e){
 e.preventDefault();if(!cart.length){$("checkout-msg").textContent="장바구니가 비어 있습니다.";return}
 $("checkout-msg").textContent="주문 접수 중…";
 try{
  const payload={buyer_name:$("buyer-name").value.trim(),buyer_phone:$("buyer-phone").value.trim(),buyer_email:$("buyer-email").value.trim()||null,shipping_address:$("buyer-address").value.trim(),note:$("buyer-note").value.trim()||null};
  const items=cart.map(x=>({product_id:x.id,quantity:x.qty}));
  const {data:orderId,error}=await db.rpc("ecc_place_order",{p_order:payload,p_items:items});if(error)throw error;
  cart=[];cartSave();$("checkout-form").reset();$("checkout-msg").textContent="주문이 접수되었습니다. 주문번호: "+order.id;setTimeout(()=>{modal("checkout-modal",false);modal("cart-modal",false)},2200);
 }catch(err){$("checkout-msg").textContent="주문 접수 실패: "+(err.message||"오류가 발생했습니다.")}
}
document.addEventListener("DOMContentLoaded",()=>{
 document.querySelectorAll("[data-category]").forEach(b=>b.onclick=()=>setCategory(b.dataset.category));
 $("shop-search").addEventListener("input",render);
 $("cart-open").onclick=()=>{renderCart();modal("cart-modal",true)};$("cart-close").onclick=()=>modal("cart-modal",false);
 $("checkout-open").onclick=()=>{if(!cart.length)return;modal("checkout-modal",true)};$("checkout-close").onclick=()=>modal("checkout-modal",false);
 $("checkout-form").onsubmit=checkout;cartSave();load();
});
})();