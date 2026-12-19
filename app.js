(function(){
"use strict";
const CFG=window.TOREYEH_CONFIG||{};
const API=(CFG.API_BASE_URL||"").replace(/\/$/,"");
const $=id=>document.getElementById(id);
const loginView=$("loginView"),dashboardView=$("dashboardView"),loading=$("appLoading");
const storeKey="toreyehCentralAdminSitesV1";
const defaults={shop:{name:"TOREYEH SHOP",url:""},livestock:{name:"BOSASO LIVESTOCK",url:""},portfolio:{name:"CV / PORTFOLIO",url:""},other:{name:"OTHER WEBSITES",url:""}};
let saved={},current="",csrfToken="",toastTimer=null;
try{saved=JSON.parse(localStorage.getItem(storeKey)||"{}")||{};}catch(e){saved={};}
if(!Array.isArray(saved.deleted))saved.deleted=[];
function notify(message){const t=$("toast");t.textContent=message;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2800);}
function setView(view){loading.hidden=true;loginView.hidden=view!=="login";dashboardView.hidden=view!=="dashboard";}
function apiUrl(path){if(!API)throw new Error("API_BASE_URL is not configured in config.js");return API+path;}
async function api(path,options={}){
 const headers={...(options.headers||{})};
 if(options.body!==undefined)headers["Content-Type"]="application/json";
 const response=await fetch(apiUrl(path),{...options,headers,credentials:"include",cache:"no-store"});
 const text=await response.text();let data={};try{data=text?JSON.parse(text):{};}catch(e){data={message:text||"Unexpected server response"};}
 if(!response.ok){const error=new Error(data.error||data.message||("Request failed ("+response.status+")"));error.status=response.status;error.data=data;throw error;}
 return data;
}
function showLoginError(message){$("loginError").textContent=message;$("loginError").hidden=false;}
async function checkSession(){
 try{const data=await api("/admin/session",{method:"GET"});
   if(data.csrfToken||data.csrf_token||data.csrf)csrfToken=data.csrfToken||data.csrf_token||data.csrf;
   setView("dashboard");await refreshHealth();renderDirectory();
 }catch(e){csrfToken="";setView("login");}
}
$("loginForm").addEventListener("submit",async event=>{
 event.preventDefault();$("loginError").hidden=true;
 const button=$("loginButton");button.disabled=true;button.textContent="Signing in…";
 const email=$("loginEmail").value.trim();const secret=$("loginSecret").value;
 try{
  const result=await api("/admin/login",{method:"POST",body:JSON.stringify({email,secret})});
  csrfToken=result.csrfToken||result.csrf_token||result.csrf||"";
  $("loginSecret").value="";
  const session=await api("/admin/session",{method:"GET"});
  csrfToken=session.csrfToken||session.csrf_token||session.csrf||csrfToken;
  setView("dashboard");await refreshHealth();renderDirectory();notify("Master Admin login successful.");
 }catch(e){showLoginError(e.message||"Login failed. Check your credentials and try again.");}
 finally{button.disabled=false;button.textContent="Secure Login";}
});
async function logout(){
 if(!csrfToken){notify("Session security token is missing. Refresh and try again.");return;}
 const button=$("logoutButton");if(button){button.disabled=true;button.textContent="Logging out…";}
 try{await api("/admin/logout",{method:"POST",headers:{"X-CSRF-Token":csrfToken},body:JSON.stringify({})});}
 catch(e){if(e.status!==401)notify("Logout request: "+e.message);}
 finally{csrfToken="";setView("login");if(button){button.disabled=false;button.textContent="Logout";}notify("You have been signed out.");}
}
$("logoutButton").addEventListener("click",logout);
async function refreshHealth(){
 try{const d=await api("/health",{method:"GET"});
  $("apiStatus").textContent=d.status||"Unknown";$("apiVersion").textContent=d.version||"—";$("databaseStatus").textContent=d.database||"—";$("authStatus").textContent=d.authentication||"—";
  $("healthUpdated").textContent="Status refreshed: "+new Date().toLocaleTimeString();
 }catch(e){$("apiStatus").textContent="Unavailable";$("apiVersion").textContent="—";$("databaseStatus").textContent="—";$("authStatus").textContent="—";$("healthUpdated").textContent=e.message;}
}
$("refreshHealth").addEventListener("click",refreshHealth);$("refreshSettingsHealth").addEventListener("click",refreshHealth);
function showPage(name){document.querySelectorAll(".page").forEach(p=>{p.hidden=p.id!=="page-"+name;p.classList.toggle("active",p.id==="page-"+name);});document.querySelectorAll(".nav-button").forEach(b=>b.classList.toggle("active",b.dataset.page===name));$("managePanel").hidden=true;}
document.querySelectorAll(".nav-button").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
function validUrl(value){try{const u=new URL(value);return u.protocol==="https:"||u.protocol==="http:";}catch(e){return false;}}
function persist(){try{localStorage.setItem(storeKey,JSON.stringify(saved));return true;}catch(e){notify("Could not save in this browser.");return false;}}
function openManage(key){current=key;const item=defaults[key]||{name:key,url:""};$("panelTitle").textContent=item.name+" — Manage";$("panelSubtitle").textContent="Website connection and central management setup.";$("siteUrl").value=(saved[key]&&saved[key].url)||item.url||"";$("managePanel").hidden=false;$("managePanel").scrollIntoView({behavior:"smooth",block:"start"});}
document.querySelectorAll("[data-site]").forEach(btn=>{if(saved.deleted.includes(btn.dataset.site))btn.hidden=true;btn.addEventListener("click",()=>{if(btn.dataset.site==="other"){showPage("websites");$("newName").focus();return;}openManage(btn.dataset.site);});});
$("closePanel").addEventListener("click",()=>$("managePanel").hidden=true);
$("saveSite").addEventListener("click",()=>{const value=$("siteUrl").value.trim();if(value&&!validUrl(value)){notify("Please enter a valid http:// or https:// website URL.");return;}saved[current]={...(saved[current]||{}),url:value};if(persist()){notify("Website details saved in this browser.");renderDirectory();}});
$("openSite").addEventListener("click",()=>{const value=$("siteUrl").value.trim()||(saved[current]&&saved[current].url);if(!value||!validUrl(value)){notify("Add a valid website URL first.");return;}window.open(value,"_blank","noopener,noreferrer");});
$("deleteWebsite").addEventListener("click",()=>{if(!current||current==="other")return;const item=defaults[current]||{name:current};if(!confirm('Remove "'+item.name+'" from this dashboard? The original website and its files will NOT be deleted.'))return;saved.deleted=saved.deleted||[];if(!saved.deleted.includes(current))saved.deleted.push(current);delete saved[current];if(persist()){const card=document.querySelector('[data-site="'+current+'"]');if(card)card.hidden=true;$("managePanel").hidden=true;notify(item.name+" removed from this dashboard.");current="";renderDirectory();}});
$("addWebsite").addEventListener("click",()=>{const name=$("newName").value.trim(),url=$("newUrl").value.trim();if(!name){notify("Enter the website name.");return;}if(!validUrl(url)){notify("Enter a valid http:// or https:// URL.");return;}saved.custom=Array.isArray(saved.custom)?saved.custom:[];saved.custom.push({name,url});if(persist()){$("newName").value="";$("newUrl").value="";renderDirectory();notify("Website added to this dashboard.");}});
function renderDirectory(){const list=$("websiteDirectory");if(!list)return;list.innerHTML="";const all=[];Object.entries(defaults).forEach(([key,item])=>{if(!saved.deleted.includes(key))all.push({key,...item,url:(saved[key]&&saved[key].url)||item.url||""});});(saved.custom||[]).forEach((item,index)=>all.push({key:"custom-"+index,...item}));if(!all.length){list.textContent="No website entries.";return;}all.forEach(item=>{const row=document.createElement("div");row.className="directory-item";const name=document.createElement("strong");name.textContent=item.name;const url=document.createElement("span");url.textContent=item.url||"No URL saved";row.append(name,url);if(defaults[item.key]){const manage=document.createElement("button");manage.className="btn secondary small";manage.type="button";manage.textContent="Individual Manage";manage.addEventListener("click",()=>openManage(item.key));row.append(manage);}else{const remove=document.createElement("button");remove.className="btn danger small";remove.type="button";remove.textContent="Remove";remove.addEventListener("click",()=>{if(!confirm('Remove "'+item.name+'" from this dashboard?'))return;saved.custom.splice(Number(item.key.split("-")[1]),1);persist();renderDirectory();});row.append(remove);}list.append(row);});}
function applyTheme(dark){document.body.classList.toggle("dark",dark);$("themeButton").textContent=dark?"Light mode":"Dark mode";$("settingsThemeButton").textContent=dark?"Use light mode":"Use dark mode";localStorage.setItem("toreyehCentralAdminDark",dark?"1":"0");}
let darkMode=false;try{darkMode=localStorage.getItem("toreyehCentralAdminDark")==="1";}catch(e){}applyTheme(darkMode);
function toggleTheme(){darkMode=!darkMode;applyTheme(darkMode);}
$("themeButton").addEventListener("click",toggleTheme);$("settingsThemeButton").addEventListener("click",toggleTheme);
$("settingsApiUrl").textContent=API||"API URL is not configured";
$("testDbButton").addEventListener("click",async()=>{const out=$("dbResult"),button=$("testDbButton");out.textContent="Testing database connection…";button.disabled=true;try{const data=await api("/db-check",{method:"GET"});out.textContent=JSON.stringify(data,null,2);notify("Database test completed.");}catch(e){out.textContent=JSON.stringify(e.data||{success:false,error:e.message},null,2);notify("Database test failed: "+e.message);}finally{button.disabled=false;}});
$("languageSelect").addEventListener("change",event=>{const so=event.target.value==="so";document.documentElement.lang=so?"so":"en";notify(so?"Somali language preference selected. Some labels remain in English until translated.":"English language selected.");});
if(!API){setView("login");showLoginError("API URL is missing. Set API_BASE_URL in config.js.");}else{checkSession();}
})();
