(function(){
  var OWNER="izaakmszarko2000-art", REPO="rosemary-host-releases";
  var DL="https://github.com/"+OWNER+"/"+REPO+"/releases/latest/download/RosemaryHost-Setup.exe";
  var links=document.querySelectorAll("[data-dl]");
  links.forEach(function(a){
    a.setAttribute("href",DL);
    a.addEventListener("click",function(){
      var s=document.getElementById("started"); s.style.display="block";
    });
  });
  fetch("https://api.github.com/repos/"+OWNER+"/"+REPO+"/releases/latest")
    .then(function(r){return r.ok?r.json():null})
    .then(function(j){
      if(!j) return;
      var a=(j.assets||[]).filter(function(x){return /Setup\.exe$/.test(x.name)})[0];
      var mb=a?Math.round(a.size/1048576)+" MB":"";
      var d=new Date(j.published_at).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"});
      document.getElementById("meta").textContent="Version "+String(j.tag_name).replace(/^v/,"")+(mb?" · "+mb:"")+" · Released "+d+" · Windows 10 or 11, 64-bit";
    }).catch(function(){});
})();
