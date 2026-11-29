(function(){
  var OWNER="izaakmszarko2000-art", REPO="rosemary-host-releases";
  // Put your Discord server invite here (for example "https://discord.gg/abc123") and the Discord buttons appear on every page.
  var DISCORD="https://discord.gg/rosemaryhost";
  var DL="https://github.com/"+OWNER+"/"+REPO+"/releases/latest/download/RosemaryHost-Setup.exe";
  document.querySelectorAll("[data-dl]").forEach(function(a){
    a.setAttribute("href",DL);
    a.addEventListener("click",function(){ var s=document.getElementById("started"); if(s) s.style.display="block"; });
  });
  if(DISCORD) document.querySelectorAll("[data-discord]").forEach(function(a){ a.setAttribute("href",DISCORD); a.style.display=a.tagName==="A"&&a.classList.contains("btn")?"inline-flex":"inline"; });
  fetch("https://api.github.com/repos/"+OWNER+"/"+REPO+"/releases/latest")
    .then(function(r){return r.ok?r.json():null})
    .then(function(j){
      if(!j) return;
      var a=(j.assets||[]).filter(function(x){return /Setup\.exe$/.test(x.name)})[0];
      var mb=a?Math.round(a.size/1048576)+" MB":"";
      var d=new Date(j.published_at).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"});
      var m=document.getElementById("meta");
      if(m) m.textContent="Version "+String(j.tag_name).replace(/^v/,"")+(mb?" · "+mb:"")+" · Released "+d+" · Windows 10 or 11, 64-bit";
      document.querySelectorAll("[data-ver]").forEach(function(e){ e.textContent="v"+String(j.tag_name).replace(/^v/,""); });
    }).catch(function(){});
  // screenshots: show the gallery only if the image files exist
  var sec=document.getElementById("shots");
  if(sec){ var figs=sec.querySelectorAll("figure"), ok=0;
    figs.forEach(function(f){ var im=f.querySelector("img");
      im.addEventListener("load",function(){ ok++; sec.style.display="block"; });
      im.addEventListener("error",function(){ f.remove(); });
      if(im.complete&&im.naturalWidth){ ok++; sec.style.display="block"; } });
  }
})();
