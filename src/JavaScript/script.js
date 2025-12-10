    const DB_NAME = 'local-files-db';
    const STORE = 'files';
    let db;
    function openDB(){
      return new Promise((res,rej)=>{
        const r = indexedDB.open(DB_NAME,1);
        r.onupgradeneeded = e => { e.target.result.createObjectStore(STORE, {keyPath:'id'}); };
        r.onsuccess = e => { db = e.target.result; res(db); };
        r.onerror = e => rej(e);
      });
    }

    function putFile(obj){
      return new Promise((res,rej)=>{
        const tx = db.transaction(STORE,'readwrite');
        tx.objectStore(STORE).put(obj);
        tx.oncomplete = ()=>res();
        tx.onerror = e => rej(e);
      });
    }

    function getAll(){
      return new Promise((res,rej)=>{
        const tx = db.transaction(STORE,'readonly');
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = ()=>res(req.result);
        req.onerror = e=>rej(e);
      });
    }

    function deleteAll(){
      return new Promise((res,rej)=>{
        const tx = db.transaction(STORE,'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete = ()=>res();
        tx.onerror = e=>rej(e);
      });
    }

    function deleteById(id){
      return new Promise((res,rej)=>{
        const tx = db.transaction(STORE,'readwrite');
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = ()=>res();
        tx.onerror = e=>rej(e);
      });
    }

    const $ = sel => document.querySelector(sel);
    const $$ = sel => Array.from(document.querySelectorAll(sel));
    const drop = $('#drop');
    const fileInput = $('#fileInput');
    const openFiles = $('#openFiles');
    const fileList = $('#fileList');
    const previewArea = $('#previewArea');
    const search = $('#search');
    const stats = $('#stats');
    const clearAllBtn = $('#clearAll');
    const downloadAllBtn = $('#downloadAll');

    function bytesToKB(n){return (n/1024).toFixed(2)}

    function renderList(items){
      fileList.innerHTML = '';
      let total=0;
      items.sort((a,b)=>b.created-a.created);
      for(const it of items){
        total += it.size||0;
        const li = document.createElement('li'); li.className='item';
        const prev = document.createElement('div'); prev.className='preview';
        const meta = document.createElement('div'); meta.className='meta';
        const name = document.createElement('b'); name.textContent = it.name;
        const small = document.createElement('small'); small.textContent = `${it.type || 'desconhecido'} • ${bytesToKB(it.size)} KB`;
        meta.appendChild(name); meta.appendChild(small);

        const actions = document.createElement('div'); actions.className='actions';
        const dl = document.createElement('button'); dl.className='btn'; dl.textContent='Baixar';
        dl.onclick = ()=>downloadBlob(it);
        const show = document.createElement('button'); show.textContent='📁'; show.style.padding='8px'; show.onclick=()=>showPreview(it);
        const del = document.createElement('button'); del.textContent='Apagar'; del.style.padding='8px'; del.onclick=async()=>{ await deleteById(it.id); loadAll(); };
        actions.appendChild(dl); actions.appendChild(show); actions.appendChild(del);

        if(it.type && it.type.startsWith('image/')){
          const img = document.createElement('img'); img.src = URL.createObjectURL(new Blob([it.data],{type:it.type})); img.onload = ()=>URL.revokeObjectURL(img.src);
          prev.appendChild(img);
        } else if(it.type === 'application/pdf'){
          const ifr = document.createElement('iframe'); ifr.src = URL.createObjectURL(new Blob([it.data],{type:it.type})); prev.appendChild(ifr);
        } else {
          prev.textContent = it.name.split('.').pop().toUpperCase(); prev.style.color = 'var(--muted)';
        }

        li.appendChild(prev); li.appendChild(meta); li.appendChild(actions);
        fileList.appendChild(li);
      }
      stats.textContent = `${items.length} arquivos • ${bytesToKB(total)} KB`;
    }

    function showPreview(it){
      previewArea.innerHTML = '';
      const blob = new Blob([it.data],{type:it.type});
      if(it.type && it.type.startsWith('image/')){
        const img = document.createElement('img'); img.src = URL.createObjectURL(blob); img.style.maxWidth='100%'; previewArea.appendChild(img);
      } else if(it.type === 'application/pdf'){
        const ifr = document.createElement('iframe'); ifr.src = URL.createObjectURL(blob); ifr.style.width='100%'; ifr.style.minHeight='480px'; previewArea.appendChild(ifr);
      } else if(it.type && (it.type.includes('json')||it.type.includes('text'))){
        const reader = new FileReader(); reader.onload = ()=>{ const pre = document.createElement('pre'); pre.textContent = reader.result; previewArea.appendChild(pre); };
        reader.readAsText(blob);
      } else {
        const p = document.createElement('div'); p.textContent = 'Preview não disponível para este tipo. Clique em Baixar para salvar.'; previewArea.appendChild(p);
      }
    }

    async function downloadBlob(it){
      const blob = new Blob([it.data],{type:it.type});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = it.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),2000);
    }

    async function handleFiles(files){
      for(const f of files){
        const arr = await f.arrayBuffer();
        const obj = { id: cryptoRandomId(), name:f.name, type:f.type, size:f.size, data:arr, created:Date.now() };
        await putFile(obj);
      }
      await loadAll();
    }

    function cryptoRandomId(){return ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g,c=> (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c/4).toString(16));}

    async function loadAll(){
      const items = await getAll();
      const q = search.value.trim().toLowerCase();
      const filtered = items.filter(it=>it.name.toLowerCase().includes(q));
      renderList(filtered);
    }

    openFiles.addEventListener('click', ()=>fileInput.click());
    fileInput.addEventListener('change', e=>{ if(e.target.files.length) handleFiles(e.target.files); fileInput.value=''; });

    drop.addEventListener('dragover', e=>{ e.preventDefault(); drop.classList.add('dragover'); });
    drop.addEventListener('dragleave', e=>{ drop.classList.remove('dragover'); });
    drop.addEventListener('drop', e=>{ e.preventDefault(); drop.classList.remove('dragover'); if(e.dataTransfer.files.length) handleFiles(e.dataTransfer.files); });

    search.addEventListener('input', ()=>loadAll());
    clearAllBtn.addEventListener('click', async ()=>{ if(confirm('Apagar todos os arquivos salvos localmente?')){ await deleteAll(); await loadAll(); previewArea.innerHTML=''; } });

    downloadAllBtn.addEventListener('click', async ()=>{
      const items = await getAll(); if(!items.length){ alert('Nenhum arquivo salvo'); return; }
      const zip = new JSZip();
      for(const it of items){ zip.file(it.name, it.data); }
      const content = await zip.generateAsync({type:'blob'});
      const a = document.createElement('a'); a.href = URL.createObjectURL(content); a.download = 'files.zip'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    });

    (async()=>{ await openDB(); await loadAll(); })();