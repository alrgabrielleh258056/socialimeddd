// 所有好友資料都保存在瀏覽器裡，重新開啟頁面也不會消失。
// AI 判讀邏輯（共同好友分類建議）目前為前端模擬：正式串接後端／社群授權時，
// 「共同好友」與「分類統計」會改由伺服器依真實社群關係圖計算後回傳。

const 預設好友 = [
  {姓名:"林小晴",平台:"Instagram",帳號:"sunny.lin",分類:"朋友",備註:"在大學社團活動認識，很喜歡拍底片。",日期:"2026-08-29",收藏:true,顏色:"#d8879c"},
  {姓名:"陳宇安",平台:"LinkedIn",帳號:"yu-an.chen",分類:"工作",備註:"設計交流會認識的產品設計師。",日期:"2026-08-28",收藏:false,顏色:"#577bba"},
  {姓名:"吳子涵",平台:"LINE",帳號:"zihan_wu",分類:"學校",備註:"同組報告的好夥伴。",日期:"2026-08-26",收藏:false,顏色:"#67a984"},
  {姓名:"黃若琳",平台:"Discord",帳號:"rolyn_art",分類:"興趣",備註:"插畫社群的朋友，常一起分享創作。",日期:"2026-08-22",收藏:true,顏色:"#8a72cb"},
  {姓名:"許嘉恩",平台:"Facebook",帳號:"jiaen.hsu",分類:"朋友",備註:"高中同學，最近開始一起運動。",日期:"2026-08-18",收藏:false,顏色:"#db9a57"}
];

// 示範用「新好友匯入」候選池：模擬社群平台新增好友後、AI 抓取基本資料＋
// 比對共同好友分類紀錄的結果。真實環境中共同好友清單會來自平台 API。
const 匯入候選 = [
  {姓名:"周安妮",帳號:"annie.c_",備註:"AI 已從 Instagram 自動抓取基本資料，尚待你確認分類。",顏色:"#db7ca4",
    共同好友:[{姓名:"陳宇安",分類:"工作",顏色:"#577bba"},{姓名:"許嘉恩",分類:"朋友",顏色:"#db9a57"},{姓名:"吳子涵",分類:"學校",顏色:"#67a984"}]},
  {姓名:"蔡柏宇",帳號:"boyu_studio",備註:"AI 已從 Instagram 自動抓取基本資料，尚待你確認分類。",顏色:"#7d91c9",
    共同好友:[{姓名:"林小晴",分類:"朋友",顏色:"#d8879c"},{姓名:"許嘉恩",分類:"朋友",顏色:"#db9a57"},{姓名:"陳宇安",分類:"工作",顏色:"#577bba"}]}
];

let 好友資料 = JSON.parse(localStorage.getItem("好友小簿資料")) || 預設好友;

// Demo 模式：每次重新整理頁面，都會清掉上一筆示範用的待處理資料、重新放入一筆新的，
// 確保畫面隨時都有一筆「未歸類匯入」可以示範 AI 抓取＋共同好友判讀的完整流程。
// 正式上線後這段應改為：只在真的收到社群平台的新好友通知時才新增一筆。
好友資料 = 好友資料.filter(好友=>!好友.示範資料);
好友資料.unshift({
  姓名:"葉思妤",平台:"Instagram",帳號:"siyu.ye",分類:"未歸類",
  備註:"這筆是示範匯入資料：AI 已抓取基本資料，請確認她與你的關係分類。",
  來源:"Instagram 新增好友連結・自動匯入（示範）",
  日期:new Date().toISOString().slice(0,10),收藏:false,顏色:"#cf789d",示範資料:true,
  共同好友:[
    {姓名:"林小晴",分類:"朋友",顏色:"#d8879c"},
    {姓名:"黃若琳",分類:"興趣",顏色:"#8a72cb"},
    {姓名:"許嘉恩",分類:"朋友",顏色:"#db9a57"}
  ]
});
localStorage.setItem("好友小簿資料",JSON.stringify(好友資料));

let 目前篩選 = "全部", 目前分類 = "全部", 由新到舊 = true, 編輯索引 = null, 目前建議 = null;
const 平台顏色 = {Instagram:"#e4769a",LINE:"#56ae7b",Facebook:"#5f86c6",LinkedIn:"#5981b7",Discord:"#8272c3",其他:"#87909d"};
const 分類顏色 = {未歸類:"#9a9fae",朋友:"#e8698f",工作:"#4f7fc7",學校:"#3fa383",興趣:"#8a72cb",家人:"#e2984f",廠商:"#6b7086"};

const 好友列表 = document.querySelector("#好友列表"), 空白狀態 = document.querySelector("#空白狀態"), 搜尋欄位 = document.querySelector("#搜尋欄位");

function 儲存資料(){localStorage.setItem("好友小簿資料",JSON.stringify(好友資料));}
function 本週數量(){return 好友資料.filter(好友=>new Date(好友.日期)>=new Date(Date.now()-604800000)).length;}
function 安全文字(文字){const 元素=document.createElement("span");元素.textContent=文字==null?"":文字;return 元素.innerHTML;}
function 日期文字(日期){const 天數=Math.floor((Date.now()-new Date(日期))/86400000);return 天數<=0?"今天新增":天數===1?"昨天新增":`${天數} 天前新增`;}

// ---------- 數字滾動動畫 ----------
function 數字動畫(元素,目標){
  const 起始=parseInt(元素.textContent,10)||0;
  if(起始===目標){元素.textContent=目標;return;}
  const 時長=650,開始時間=performance.now();
  function 更新(現在){
    const 進度=Math.min((現在-開始時間)/時長,1);
    const 緩動值=1-Math.pow(1-進度,3);
    元素.textContent=Math.round(起始+(目標-起始)*緩動值);
    if(進度<1) requestAnimationFrame(更新);
  }
  requestAnimationFrame(更新);
}

// ---------- AI 共同好友判讀邏輯（前端模擬） ----------
// 依據共同好友的既有分類做多數決；票數並列或信心不足 50% 時視為「分類分散」，不強行給建議。
function 計算AI建議(好友){
  const 共同 = 好友.共同好友;
  if(!共同 || 共同.length===0) return null;
  const 統計 = {};
  共同.forEach(c=>{統計[c.分類]=(統計[c.分類]||0)+1;});
  const 排序 = Object.entries(統計).sort((a,b)=>b[1]-a[1]);
  const [分類,次數] = 排序[0];
  const 並列 = 排序.filter(([,n])=>n===次數).length>1;
  const 信心 = Math.round(次數/共同.length*100);
  return {分類,信心,共同數:共同.length,分散:並列||信心<50};
}

function 共同好友點html(共同){
  return (共同||[]).map(c=>`<span class="共同好友點" style="--色:${c.顏色}" title="${安全文字(c.姓名)}・${安全文字(c.分類)}">${安全文字(c.姓名.slice(0,1))}</span>`).join("");
}

function 建立AI徽章(好友,索引){
  if(好友.分類!=="未歸類") return "";
  const 建議 = 計算AI建議(好友);
  if(!建議) return "";
  const 點群 = 共同好友點html(好友.共同好友);
  if(建議.分散){
    return `<div class="AI徽章 AI徽章-中性"><div class="AI徽章頭"><span class="AI圖示">◈</span><div class="AI徽章文字"><b>共同好友分類較分散</b><small>${建議.共同數} 位共同好友分屬不同分類，建議你親自確認</small></div></div><div class="共同好友條">${點群}</div></div>`;
  }
  return `<div class="AI徽章"><div class="AI徽章頭"><span class="AI圖示">✦</span><div class="AI徽章文字"><b>AI 建議分類：${安全文字(建議.分類)}</b><small>依據 ${建議.共同數} 位共同好友紀錄・信心 ${建議.信心}%</small></div></div><div class="共同好友條">${點群}</div><div class="信心軌"><i style="width:${建議.信心}%"></i></div><button type="button" class="採用建議鈕" data-index="${索引}" data-apply="${安全文字(建議.分類)}">✓ 採用此建議：${安全文字(建議.分類)}</button></div>`;
}

function 顯示平台選單(){
  const 平台們 = Object.keys(平台顏色);
  document.querySelector("#平台選單").innerHTML = 平台們.map(平台=>`<button class="平台項目" data-platform="${平台}"><i style="background:${平台顏色[平台]}"></i>${平台}<b>${好友資料.filter(好友=>好友.平台===平台).length}</b></button>`).join("");
}

function 取得顯示資料(){
  const 關鍵字 = 搜尋欄位.value.trim().toLowerCase();
  return 好友資料.filter(好友=>{
    const 符合主項 = 目前篩選==="全部" || (目前篩選==="收藏"&&好友.收藏) || (目前篩選==="未歸類"&&好友.分類==="未歸類") || (目前篩選==="本週新增"&&new Date(好友.日期)>=new Date(Date.now()-604800000)) || 好友.平台===目前篩選;
    const 文字 = `${好友.姓名}${好友.帳號}${好友.備註}${好友.分類}`.toLowerCase();
    return 符合主項 && (目前分類==="全部"||好友.分類===目前分類) && 文字.includes(關鍵字);
  }).sort((甲,乙)=>由新到舊 ? new Date(乙.日期)-new Date(甲.日期) : new Date(甲.日期)-new Date(乙.日期));
}

function 顯示好友(){
  const 資料 = 取得顯示資料();
  好友列表.innerHTML = 資料.map(好友=>{
    const 索引 = 好友資料.indexOf(好友);
    const 頭像色 = 好友.顏色 || 平台顏色[好友.平台] || "#87909d";
    const 平台色 = 平台顏色[好友.平台] || "#87909d";
    const 標籤色 = 分類顏色[好友.分類] || "#8b8fa3";
    return `<article class="好友卡 ${好友.分類==="未歸類"?"待歸類卡":""}" data-index="${索引}">
      <div class="卡片頂部">
        <span class="頭像" style="--色:${頭像色}">${安全文字(好友.姓名.slice(0,1))}</span>
        <span class="平台標籤"><i style="background:${平台色}"></i>${安全文字(好友.平台)}</span>
      </div>
      <button class="收藏鈕 ${好友.收藏?"已收藏":""}" data-index="${索引}">${好友.收藏?"♥":"♡"}</button>
      <h3 class="好友名稱">${安全文字(好友.姓名)}</h3>
      <p class="帳號">@ ${安全文字(好友.帳號)}</p>
      <div class="來源列"><span class="來源點"></span>${安全文字(好友.來源||"手動建立紀錄")}</div>
      ${建立AI徽章(好友,索引)}
      <p class="備註">${安全文字(好友.備註||"尚未留下備註")}</p>
      <hr>
      <div class="卡片底部"><span class="分類標籤" style="--標籤色:${標籤色}">分類：${安全文字(好友.分類)}</span><span class="日期">${日期文字(好友.日期)}</span></div>
    </article>`;
  }).join("");
  好友列表.hidden = 資料.length===0;
  空白狀態.hidden = 資料.length!==0;
  document.querySelector("#列表說明").textContent = `正在顯示 ${資料.length} 位好友`;
  觸發卡片進場();
}

function 觸發卡片進場(){
  好友列表.querySelectorAll(".好友卡").forEach((卡片,i)=>{
    setTimeout(()=>卡片.classList.add("卡片可見"), Math.min(i*45,320));
  });
}

function 更新畫面(){
  const 分類們 = ["全部","未歸類","朋友","廠商","工作","學校","興趣","家人"];
  const 未歸類 = 好友資料.filter(好友=>好友.分類==="未歸類").length;
  document.querySelector("#分類篩選").innerHTML = 分類們.map(分類=>{
    const 色 = 分類顏色[分類];
    return `<button class="分類按鈕 ${目前分類===分類?"啟用":""}" data-category="${分類}"${色?` style="--膠色:${色}"`:""}>${分類}</button>`;
  }).join("");
  數字動畫(document.querySelector("#好友總數"), 好友資料.length);
  數字動畫(document.querySelector("#本週新增"), 本週數量());
  數字動畫(document.querySelector("#平台數量"), new Set(好友資料.map(好友=>好友.平台)).size);
  document.querySelector("#全部數量").textContent = 好友資料.length;
  document.querySelector("#本週數量").textContent = 本週數量();
  document.querySelector("#收藏數量").textContent = 好友資料.filter(好友=>好友.收藏).length;
  document.querySelector("#未歸類數量").textContent = 未歸類;
  document.querySelector("#通知數量").textContent = 未歸類;
  document.querySelector("#匯入通知").hidden = 未歸類===0;
  document.querySelector(".通知項目").classList.toggle("有通知", 未歸類>0);
  顯示平台選單();
  顯示好友();
}

// ---------- Toast 通知 ----------
function 顯示通知(圖示,標題,內容,時長=4500){
  const 容器 = document.querySelector("#toast堆疊");
  const 元素 = document.createElement("div");
  元素.className = "toast";
  元素.innerHTML = `<em>${圖示}</em><div><b>${標題}</b><small>${內容}</small></div>`;
  容器.appendChild(元素);
  requestAnimationFrame(()=>requestAnimationFrame(()=>元素.classList.add("顯示")));
  setTimeout(()=>{
    元素.classList.remove("顯示");
    setTimeout(()=>元素.remove(),500);
  },時長);
}

// ---------- 彩帶慶祝效果（完成分類時觸發） ----------
function 觸發彩帶(來源元素){
  const 層 = document.querySelector("#彩帶層");
  const 範圍 = 來源元素.getBoundingClientRect();
  const 原點X = 範圍.left + 範圍.width/2, 原點Y = 範圍.top + 範圍.height/2;
  const 顏色們 = ["#5a4bdb","#00b48a","#e2984f","#e8698f","#4f7fc7"];
  for(let i=0;i<26;i++){
    const 片 = document.createElement("span");
    片.className = "彩帶";
    const 角度 = Math.random()*Math.PI*2, 距離 = 60+Math.random()*100;
    片.style.left = 原點X+"px";
    片.style.top = 原點Y+"px";
    片.style.background = 顏色們[i%顏色們.length];
    片.style.setProperty("--tx", Math.cos(角度)*距離+"px");
    片.style.setProperty("--ty", (Math.sin(角度)*距離-50)+"px");
    片.style.setProperty("--rot", (Math.random()*520-260)+"deg");
    層.appendChild(片);
    setTimeout(()=>片.remove(),1000);
  }
}

// ---------- 自訂游標（僅精確指標裝置，如滑鼠） ----------
function 初始化游標(){
  if(!window.matchMedia("(pointer:fine)").matches) return;
  document.body.classList.add("自訂游標");
  const 點 = document.querySelector(".游標點"), 環 = document.querySelector(".游標環");
  let 滑鼠X = innerWidth/2, 滑鼠Y = innerHeight/2, 環X = 滑鼠X, 環Y = 滑鼠Y;
  window.addEventListener("mousemove", e=>{
    滑鼠X=e.clientX; 滑鼠Y=e.clientY;
    點.style.transform = `translate(${滑鼠X}px,${滑鼠Y}px) translate(-50%,-50%)`;
  });
  document.addEventListener("mouseover", e=>{
    if(e.target.closest("button,a,.好友卡,.分類按鈕,.選單項目,.平台項目")){點.classList.add("懸浮");環.classList.add("懸浮");}
  });
  document.addEventListener("mouseout", e=>{
    if(e.target.closest("button,a,.好友卡,.分類按鈕,.選單項目,.平台項目")){點.classList.remove("懸浮");環.classList.remove("懸浮");}
  });
  (function 動畫(){
    環X += (滑鼠X-環X)*0.18; 環Y += (滑鼠Y-環Y)*0.18;
    環.style.transform = `translate(${環X}px,${環Y}px) translate(-50%,-50%)`;
    requestAnimationFrame(動畫);
  })();
}

// ---------- 頂部導覽列：捲動時轉為玻璃擬態 ----------
window.addEventListener("scroll", ()=>{
  document.querySelector(".頂部").classList.toggle("捲動", window.scrollY>8);
}, {passive:true});

// ---------- 新增／整理表單 ----------
function 開啟新增(){
  if(編輯索引===null){
    document.querySelector("#表單小標").textContent = "建立新紀錄";
    document.querySelector("#表單標題文字").textContent = "新增好友";
    document.querySelector("#儲存按鈕").textContent = "儲存好友紀錄";
    document.querySelector("#AI建議卡").hidden = true;
    目前建議 = null;
  }
  document.querySelector("#彈窗遮罩").hidden = false;
  document.querySelector("#新增表單").classList.add("顯示");
  document.querySelector("[name='姓名']").focus();
}
function 關閉新增(){
  編輯索引 = null; 目前建議 = null;
  document.querySelector("#好友表單").reset();
  document.querySelector("#彈窗遮罩").hidden = true;
  document.querySelector("#新增表單").classList.remove("顯示");
}
function 更新AI建議卡(好友){
  const 區塊 = document.querySelector("#AI建議卡");
  const 建議 = 好友.分類==="未歸類" ? 計算AI建議(好友) : null;
  目前建議 = 建議;
  if(!建議){區塊.hidden=true; return;}
  區塊.hidden = false;
  document.querySelector("#共同好友列").innerHTML = 共同好友點html(好友.共同好友);
  if(建議.分散){
    document.querySelector("#AI建議文字").textContent = `${建議.共同數} 位共同好友分屬不同分類，AI 無法給出明確建議，請你親自判斷。`;
    document.querySelector("#AI信心條").style.width = "0%";
    document.querySelector("#套用建議鈕").hidden = true;
  }else{
    document.querySelector("#AI建議文字").textContent = `依據 ${建議.共同數} 位共同好友的分類紀錄，AI 判斷這位好友最可能屬於「${建議.分類}」，信心指數 ${建議.信心}%。`;
    document.querySelector("#AI信心條").style.width = 建議.信心+"%";
    document.querySelector("#套用建議鈕").hidden = false;
  }
}
function 開啟整理表單(索引){
  const 好友 = 好友資料[索引], 表單 = document.querySelector("#好友表單");
  編輯索引 = 索引;
  表單.姓名.value = 好友.姓名;
  表單.平台.value = 好友.平台;
  表單.帳號.value = 好友.帳號;
  表單.分類.value = 好友.分類;
  表單.備註.value = 好友.備註;
  表單.收藏.checked = 好友.收藏;
  document.querySelector("#表單小標").textContent = "匯入資料等待整理";
  document.querySelector("#表單標題文字").textContent = "確認好友分類";
  document.querySelector("#儲存按鈕").textContent = "完成分類並儲存";
  更新AI建議卡(好友);
  開啟新增();
}

document.querySelector("#開啟新增").addEventListener("click",開啟新增);
document.querySelector("#空白新增").addEventListener("click",開啟新增);
document.querySelector("#關閉新增").addEventListener("click",關閉新增);
document.querySelector("#彈窗遮罩").addEventListener("click",關閉新增);
document.querySelector("#套用建議鈕").addEventListener("click",()=>{
  if(!目前建議) return;
  document.querySelector("#好友表單").分類.value = 目前建議.分類;
});
搜尋欄位.addEventListener("input",顯示好友);

document.querySelector("#分類排序").addEventListener("click",事件=>{
  由新到舊 = !由新到舊;
  事件.currentTarget.textContent = 由新到舊 ? "↕ 最近新增" : "↕ 最早新增";
  顯示好友();
});
document.querySelector("#切換檢視").addEventListener("click",事件=>{
  好友列表.classList.toggle("列表檢視");
  事件.currentTarget.textContent = 好友列表.classList.contains("列表檢視") ? "☰" : "▦";
});

document.querySelector("#好友表單").addEventListener("submit",事件=>{
  事件.preventDefault();
  const 資料 = new FormData(事件.target);
  const 平台 = 資料.get("平台");
  const 是完成分類 = 編輯索引!==null && 好友資料[編輯索引].分類==="未歸類" && 資料.get("分類")!=="未歸類";
  const 新資料 = {姓名:資料.get("姓名"),平台,帳號:資料.get("帳號"),分類:資料.get("分類"),備註:資料.get("備註"),收藏:資料.get("收藏")==="on",日期:new Date().toISOString().slice(0,10),來源:"手動新增",顏色:平台顏色[平台]};
  if(編輯索引===null){
    好友資料.unshift(新資料);
    儲存資料(); 顯示通知("✅","已新增好友",`「${安全文字(新資料.姓名)}」已加入你的好友小簿。`);
  }else{
    const 姓名 = 好友資料[編輯索引].姓名;
    好友資料[編輯索引] = {...好友資料[編輯索引], ...新資料, 來源:好友資料[編輯索引].來源};
    儲存資料();
    if(是完成分類){
      顯示通知("✨","已完成分類",`「${安全文字(姓名)}」已歸類為「${安全文字(新資料.分類)}」。`);
      const 儲存鈕 = document.querySelector("#儲存按鈕");
      觸發彩帶(儲存鈕);
    }else{
      顯示通知("✅","已更新資料",`「${安全文字(姓名)}」的紀錄已更新。`);
    }
  }
  編輯索引 = null;
  事件.target.reset();
  關閉新增();
  更新畫面();
});

document.addEventListener("click",事件=>{
  const 主按鈕 = 事件.target.closest(".選單項目"), 平台按鈕 = 事件.target.closest(".平台項目"), 分類按鈕 = 事件.target.closest(".分類按鈕");
  if(主按鈕){
    目前篩選 = 主按鈕.dataset.filter;
    document.querySelectorAll(".選單項目").forEach(按鈕=>按鈕.classList.toggle("啟用",按鈕===主按鈕));
    const 名稱 = 主按鈕.childNodes[1].textContent.trim();
    document.querySelector("#目前篩選").textContent = 名稱;
    document.querySelector("#頁面標題").textContent = 名稱;
    document.querySelector(".側欄").classList.remove("打開");
    顯示好友();
  }
  if(平台按鈕){
    目前篩選 = 平台按鈕.dataset.platform;
    document.querySelectorAll(".選單項目").forEach(按鈕=>按鈕.classList.remove("啟用"));
    document.querySelector("#目前篩選").textContent = 目前篩選;
    document.querySelector("#頁面標題").textContent = 目前篩選;
    document.querySelector(".側欄").classList.remove("打開");
    顯示好友();
  }
  if(分類按鈕){
    目前分類 = 分類按鈕.dataset.category;
    更新畫面();
  }
});

// 收藏／AI 建議採用：委派在好友格線上，優先於卡片本身的點擊（開啟整理表單）判斷
好友列表.addEventListener("click",事件=>{
  const 採用鈕 = 事件.target.closest(".採用建議鈕");
  if(採用鈕){
    事件.stopPropagation();
    const 索引 = Number(採用鈕.dataset.index);
    const 好友 = 好友資料[索引];
    好友.分類 = 採用鈕.dataset.apply;
    好友.AI採用 = true;
    儲存資料();
    顯示通知("✨","已完成分類",`「${安全文字(好友.姓名)}」已歸類為「${安全文字(好友.分類)}」。`);
    觸發彩帶(採用鈕);
    更新畫面();
    return;
  }
  const 收藏鈕 = 事件.target.closest(".收藏鈕");
  if(收藏鈕){
    事件.stopPropagation();
    const 索引 = Number(收藏鈕.dataset.index);
    好友資料[索引].收藏 = !好友資料[索引].收藏;
    儲存資料();
    收藏鈕.classList.add("跳動");
    setTimeout(()=>收藏鈕.classList.remove("跳動"),500);
    更新畫面();
    return;
  }
  if(事件.target.closest("button")) return;
  const 卡片 = 事件.target.closest(".好友卡");
  if(!卡片) return;
  const 索引 = Number(卡片.dataset.index);
  const 好友 = 好友資料[索引];
  if(!好友 || 好友.分類!=="未歸類") return;
  開啟整理表單(索引);
});

function 開啟說明(){document.querySelector("#彈窗遮罩").hidden=false;document.querySelector("#說明彈窗").hidden=false;}
function 關閉說明(){document.querySelector("#彈窗遮罩").hidden=true;document.querySelector("#說明彈窗").hidden=true;}
document.querySelector("#開啟說明").addEventListener("click",開啟說明);
document.querySelector("#關閉說明").addEventListener("click",關閉說明);
document.querySelector("#知道了").addEventListener("click",關閉說明);
document.querySelector("#手機選單").addEventListener("click",()=>document.querySelector(".側欄").classList.toggle("打開"));
document.addEventListener("keydown",事件=>{
  if(事件.key==="Escape"){關閉新增();關閉說明();}
  if(事件.key==="/" && document.activeElement!==搜尋欄位 && !["INPUT","TEXTAREA"].includes(document.activeElement.tagName)){
    事件.preventDefault();
    搜尋欄位.focus();
  }
});

// 這是本機展示用的匯入事件，之後接上正式社群授權（如 LINE Notify／Instagram API）時，
// 會由平台的 webhook 通知取代，並即時帶入真實的共同好友清單。
document.querySelector("#示範匯入").addEventListener("click",()=>{
  const 未歸類數 = 好友資料.filter(好友=>好友.分類==="未歸類").length;
  const 候選 = 匯入候選[未歸類數 % 匯入候選.length];
  好友資料.unshift({...候選,平台:"Instagram",分類:"未歸類",來源:"Instagram 新增好友連結・自動匯入",日期:new Date().toISOString().slice(0,10),收藏:false});
  儲存資料();
  更新畫面();
  顯示通知("📥","偵測到新的好友匯入",`已從 Instagram 自動抓取「${安全文字(候選.姓名)}」的基本資料，AI 也一併比對了共同好友紀錄。`);
});

document.querySelector("#查看匯入").addEventListener("click",()=>{
  目前篩選 = "未歸類"; 目前分類 = "全部";
  document.querySelectorAll(".選單項目").forEach(按鈕=>按鈕.classList.toggle("啟用",按鈕.dataset.filter==="未歸類"));
  document.querySelector("#目前篩選").textContent = "未歸類匯入";
  document.querySelector("#頁面標題").textContent = "未歸類匯入";
  更新畫面();
  document.querySelector(".好友區塊").scrollIntoView({behavior:"smooth"});
});

初始化游標();
更新畫面();

// 每次開啟頁面都模擬一次「社群新增好友 → 自動建立紀錄 → 彈出通知」的完整流程（demo 用）。
setTimeout(()=>{
  顯示通知("🔔","自動偵測到新好友","已從 Instagram 抓取到「葉思妤」的基本資料，AI 也比對了你們的共同好友，請至「未歸類匯入」確認分類。");
},900);
