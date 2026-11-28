(function(){
  var NAMES={fun:"Fun",mod:"Moderation",util:"Utility",com:"Community",discord:"Server tools",troll:"Pranks"};
  var all=[],cat="all",box=document.getElementById("cmds"),q=document.getElementById("q"),chips=document.getElementById("chips"),count=document.getElementById("count");
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
  function draw(){
    var t=q.value.trim().toLowerCase();
    var list=all.filter(function(c){return (cat==="all"||c.category===cat)&&(!t||c.name.indexOf(t)>-1||c.description.toLowerCase().indexOf(t)>-1)});
    count.textContent=list.length+" of "+all.length+" commands";
    box.innerHTML=list.map(function(c){
      return '<div class="glass cmd"><b>/'+esc(c.name)+'</b>'+(c.public?'':'<span class="badge">staff</span>')+'<p>'+esc(c.description)+'</p>'+
        (c.options&&c.options.length?'<div class="opts">'+c.options.map(esc).join(" · ")+'</div>':'')+'</div>';
    }).join("")||'<p>No commands match that search.</p>';
  }
  fetch("data/commands.json").then(function(r){return r.json()}).then(function(d){
    all=d; var counts={};
    d.forEach(function(c){counts[c.category]=(counts[c.category]||0)+1});
    chips.innerHTML='<button class="chip on" data-c="all">All ('+d.length+')</button>'+Object.keys(NAMES).filter(function(k){return counts[k]}).map(function(k){return '<button class="chip" data-c="'+k+'">'+NAMES[k]+' ('+counts[k]+')</button>'}).join("");
    chips.addEventListener("click",function(e){var b=e.target.closest(".chip"); if(!b) return; cat=b.getAttribute("data-c"); chips.querySelectorAll(".chip").forEach(function(x){x.classList.toggle("on",x===b)}); draw();});
    q.addEventListener("input",draw); draw();
  }).catch(function(){ box.innerHTML='<p>Could not load the command list. Try refreshing.</p>'; });
})();
