;(function(){
const $=s=>document.querySelector(s)
const modal=$('#modal')
const hasData=!!window.archive
const title=$('#title')
title.textContent="Your recap"
$('#info').hidden=!hasData
function launch(){
  $('#fallback').hidden=false
  location.href='imessage-wrapped://import'
}
$('#launchImport').onclick=launch
if(hasData)$('#setupBtn').textContent='Import again'
function guide(){
  modal.className=''
  modal.innerHTML=`<div class="modal-head"><h2>Import from your Mac</h2><button class="close" aria-label="Close">×</button></div>
  <div class="prose">
    <button class="primary" id="openImporter">Import from Mac</button>
    <ol>
    <li>Allow your browser to open <b>Import Messages</b>, then click <b>Continue to Import</b> in the app. If the app doesn’t open, double-click <b>Import Messages.app</b> beside this page in Finder.</li>
    <li>If the picker appears, click <b>Go to Messages folder</b>, then <b>Select</b>. You can also press ⇧⌘G and enter <code>~/Library/Messages</code>.</li>
    <li>Choose <b>Use Contacts</b> to match names or <b>Skip Contacts</b> for masked labels. The recap opens after import.</li></ol>
    <p>Only messages available on this Mac are included. The importer prioritizes the copy in <code>import</code> when present. Refresh that copy before importing again.</p>
    <details><summary>What if macOS blocks access?</summary><p>Quit Messages. In Finder, press ⇧⌘G and enter <code>~/Library/Messages</code>. Copy <code>chat.db</code> and any <code>chat.db-wal</code> and <code>chat.db-shm</code> files into the <code>import</code> folder beside the importer. Keep the originals in place. Run the importer again.</p></details>
    <h3>Keep your data private</h3>
    <p>The <code>private</code> folder holds unencrypted message text and names. The optional database copy contains more sensitive information. Keep the whole folder off shared drives and out of cloud sync. The site runs offline.</p>
    ${hasData?'':'<h3>Preview without importing</h3><p>Try sample data uses fictional conversations. Your messages will replace the preview only after a successful import.</p>'}</div>`
  modal.querySelector('.close').onclick=()=>modal.close()
  $('#openImporter').onclick=launch
  modal.showModal()
}
$('#setupBtn').onclick=guide
$('#help').onclick=guide
$('#info').onclick=guide
$('#exitDemo').onclick=()=>location.reload()
const load=src=>new Promise((resolve,reject)=>{
  const el=document.createElement('script')
  el.src=src;el.onload=resolve;el.onerror=reject
  document.head.append(el)
})
async function start(){
  try{
    if(!hasData)await load('sample.js')
    $('#demo').hidden=hasData
    $('#info').hidden=false
    $('#startGuide').hidden=true
    $('#dashboard').hidden=false
    await load('app.js')
  }catch{
    $('#startGuide').hidden=false
    $('#dashboard').hidden=true
    $('#help').textContent='Could not load. See import instructions'
  }
}
if(hasData)start()
else{
  $('.hero-actions').hidden=true
  $('#preview').onclick=()=>{$('#preview').disabled=true;$('.hero-actions').hidden=false;start()}
}
})()
